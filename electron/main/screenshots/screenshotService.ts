/**
 * 截图会话服务。
 * 屏幕来源、文件路径和系统输入全部留在主进程，渲染进程只接触当前会话的数据。
 */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  nativeImage,
  screen,
  shell,
  systemPreferences,
  type Display,
  type NativeImage,
} from 'electron'
import type {
  LongScreenshotFrame,
  LongScreenshotInput,
  LongScreenshotStepResult,
  PinnedScreenshotView,
  ScreenshotOutputInput,
  ScreenshotOutputResult,
  ScreenshotRectangle,
  ScreenshotSessionView,
  ScreenshotStartResult,
} from '@shared/screenshot'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import { resolveApplicationIconPath } from '../app/icon'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rendererEntry = path.join(__dirname, '../dist/index.html')
const MAX_OUTPUT_BYTES = 200 * 1024 * 1024
const MAX_PIN_COUNT = 12

interface CapturedDisplay {
  display: Display
  image: NativeImage
  dataUrl: string
}

interface ScreenshotSession {
  id: string
  frames: Map<string, CapturedDisplay>
  overlayWindows: Map<string, BrowserWindow>
  windowDisplayIds: Map<number, string>
  activeDisplayId: string
  longCapture?: LongScreenshotInput
}

interface PinnedScreenshot {
  id: string
  dataUrl: string
  window: BrowserWindow
  opacity: number
  hideToolbar: boolean
}

export class ScreenshotService {
  private session: ScreenshotSession | undefined
  private readonly pins = new Map<string, PinnedScreenshot>()
  private isClosingSession = false

  constructor(private readonly settingsService: ApplicationSettingsService) {}

  async start(): Promise<ScreenshotStartResult> {
    if (this.session) {
      return { status: 'busy', message: '已有截图正在进行，请先完成或取消。' }
    }
    if (process.platform === 'darwin') {
      const permission = systemPreferences.getMediaAccessStatus('screen')
      if (permission === 'denied' || permission === 'restricted') {
        return {
          status: 'permission-denied',
          message: '请在系统设置中允许桌面工作台录制屏幕，然后重新截图。',
        }
      }
    }

    try {
      const displays = screen.getAllDisplays()
      const frames = await this.captureDisplays(displays)
      if (!frames.size) {
        return { status: 'error', message: '暂时无法读取屏幕画面，请稍后重试。' }
      }

      const activeDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
      const activeDisplayId = frames.has(String(activeDisplay.id))
        ? String(activeDisplay.id)
        : (frames.keys().next().value as string)
      const session: ScreenshotSession = {
        id: randomUUID(),
        frames,
        overlayWindows: new Map(),
        windowDisplayIds: new Map(),
        activeDisplayId,
      }
      this.session = session

      await Promise.all(
        [...frames.values()].map(async (frame) => {
          const displayId = String(frame.display.id)
          const overlayWindow = this.createOverlayWindow(session.id, frame.display)
          session.overlayWindows.set(displayId, overlayWindow)
          session.windowDisplayIds.set(overlayWindow.webContents.id, displayId)
          await this.loadRenderer(overlayWindow, {
            window: 'screenshot',
            sessionId: session.id,
            displayId,
          })
        }),
      )

      for (const [displayId, overlayWindow] of session.overlayWindows) {
        if (displayId === activeDisplayId) continue
        overlayWindow.showInactive()
      }
      const activeWindow = session.overlayWindows.get(activeDisplayId)
      activeWindow?.show()
      activeWindow?.focus()
      return { status: 'success', sessionId: session.id }
    } catch {
      this.closeSessionWindows()
      return { status: 'error', message: '截图启动失败，请检查屏幕录制权限后重试。' }
    }
  }

  getSessionView(webContentsId: number, sessionId: string): ScreenshotSessionView {
    const session = this.requireSession(sessionId)
    const displayId = session.windowDisplayIds.get(webContentsId)
    if (!displayId) throw new Error('当前窗口不属于该截图会话。')
    const frame = session.frames.get(displayId)
    if (!frame) throw new Error('截图画面不存在。')
    const imageSize = frame.image.getSize()
    return {
      sessionId,
      displayId,
      displayBounds: frame.display.bounds,
      imageDataUrl: frame.dataUrl,
      imageSize,
      preferences: this.settingsService.getApplicationSettings().screenshotPreferences,
    }
  }

  async finish(
    webContentsId: number,
    input: ScreenshotOutputInput,
  ): Promise<ScreenshotOutputResult> {
    const session = this.requireOwnedSession(webContentsId, input.sessionId)
    if (!input.bytes.byteLength || input.bytes.byteLength > MAX_OUTPUT_BYTES) {
      return { status: 'error', message: '截图数据大小无效，无法完成输出。' }
    }

    const imageBuffer = Buffer.from(input.bytes)
    const image = nativeImage.createFromBuffer(imageBuffer)
    if (image.isEmpty()) {
      return { status: 'error', message: '截图图像无效，请重新选择区域。' }
    }

    const preferences = this.settingsService.getApplicationSettings().screenshotPreferences
    try {
      if (input.action === 'save') {
        const extension = input.format === 'jpeg' ? 'jpg' : 'png'
        const ownerWindow = [...session.overlayWindows.values()].find(
          (overlayWindow) => overlayWindow.webContents.id === webContentsId,
        )
        const saveDialogOptions = {
          title: '保存截图',
          defaultPath: `桌面工作台截图-${this.formatTimestamp()}.${extension}`,
          filters: [
            input.format === 'jpeg'
              ? { name: 'JPEG 图片', extensions: ['jpg', 'jpeg'] }
              : { name: 'PNG 图片', extensions: ['png'] },
          ],
        }
        const result = ownerWindow
          ? await dialog.showSaveDialog(ownerWindow, saveDialogOptions)
          : await dialog.showSaveDialog(saveDialogOptions)
        if (result.canceled || !result.filePath) {
          return { status: 'cancelled', message: '已取消保存截图。' }
        }
        await writeFile(result.filePath, imageBuffer)
        if (preferences.autoCopy) clipboard.writeImage(image)
        this.completeSession(preferences.playSound)
        return { status: 'success', message: '截图已保存。' }
      }

      if (input.action === 'pin') {
        if (this.pins.size >= MAX_PIN_COUNT) {
          return {
            status: 'error',
            message: `最多可同时固定 ${MAX_PIN_COUNT} 张截图，请关闭部分贴图后重试。`,
          }
        }
        if (preferences.autoCopy) clipboard.writeImage(image)
        const pinId = this.createPinnedScreenshot(image, input.format)
        this.completeSession(preferences.playSound)
        return { status: 'success', message: '截图已固定在桌面。', pinId }
      }

      clipboard.writeImage(image)
      this.completeSession(preferences.playSound)
      return { status: 'success', message: '截图已复制到剪贴板。' }
    } catch {
      // 输出失败时保留会话，允许用户改用其他输出方式。
      if (!session.overlayWindows.size) this.closeSessionWindows()
      return { status: 'error', message: '截图输出失败，请稍后重试。' }
    }
  }

  cancel(webContentsId: number, sessionId: string) {
    this.requireOwnedSession(webContentsId, sessionId)
    this.closeSessionWindows()
  }

  async beginLongCapture(
    webContentsId: number,
    input: LongScreenshotInput,
  ): Promise<LongScreenshotStepResult> {
    const session = this.requireOwnedSession(webContentsId, input.sessionId)
    if (session.windowDisplayIds.get(webContentsId) !== input.displayId) {
      return { status: 'error', message: '当前窗口不能读取其他显示器的截图区域。' }
    }
    const frame = session.frames.get(input.displayId)
    if (!frame || !this.isValidSelection(input.selection, frame.display.bounds)) {
      return { status: 'error', message: '长截图区域无效，请重新选择。' }
    }
    session.longCapture = input
    for (const overlayWindow of session.overlayWindows.values()) overlayWindow.hide()
    await new Promise<void>((resolve) => setTimeout(resolve, 220))
    return { status: 'success' }
  }

  async captureLongFrame(
    webContentsId: number,
    sessionId: string,
  ): Promise<LongScreenshotFrame> {
    const session = this.requireOwnedSession(webContentsId, sessionId)
    const input = session.longCapture
    if (!input) throw new Error('长截图尚未开始。')
    const captured = await this.captureDisplay(input.displayId)
    const sourceSize = captured.image.getSize()
    const displayBounds = captured.display.bounds
    const scaleX = sourceSize.width / displayBounds.width
    const scaleY = sourceSize.height / displayBounds.height
    const crop = this.toPixelRectangle(input.selection, scaleX, scaleY, sourceSize)
    const image = captured.image.crop(crop)
    return { dataUrl: image.toDataURL(), size: image.getSize() }
  }

  async scrollLongCapture(
    webContentsId: number,
    sessionId: string,
  ): Promise<LongScreenshotStepResult> {
    const session = this.requireOwnedSession(webContentsId, sessionId)
    if (!session.longCapture) return { status: 'error', message: '长截图尚未开始。' }
    const preferences = this.settingsService.getApplicationSettings().screenshotPreferences
    if (preferences.longCaptureMode === 'manual') {
      return { status: 'unsupported', message: '请手动滚动目标窗口。' }
    }

    try {
      if (process.platform === 'win32') {
        await this.executeFixedCommand('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{PGDN}')",
        ])
        return { status: 'success' }
      }
      if (process.platform === 'darwin') {
        await this.executeFixedCommand('osascript', [
          '-e',
          'tell application "System Events" to key code 121',
        ])
        return { status: 'success' }
      }
      return {
        status: 'unsupported',
        message: '当前系统暂不支持自动滚动，请手动滚动目标窗口。',
      }
    } catch {
      return {
        status: 'unsupported',
        message: '无法自动滚动目标窗口，请切换为手动滚动后继续。',
      }
    }
  }

  restoreLongCapture(webContentsId: number, sessionId: string) {
    const session = this.requireOwnedSession(webContentsId, sessionId)
    const activeDisplayId = session.longCapture?.displayId ?? session.activeDisplayId
    session.longCapture = undefined
    const activeWindow = session.overlayWindows.get(activeDisplayId)
    activeWindow?.show()
    activeWindow?.focus()
  }

  getPinView(webContentsId: number, pinId: string): PinnedScreenshotView {
    const pin = this.requirePin(pinId)
    if (pin.window.webContents.id !== webContentsId) {
      throw new Error('当前窗口无权读取该贴图。')
    }
    return {
      pinId,
      imageDataUrl: pin.dataUrl,
      opacity: pin.opacity,
      hideToolbar: pin.hideToolbar,
    }
  }

  closePin(webContentsId: number, pinId: string) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    if (pin.window.isDestroyed()) return
    pin.window.hide()
    setTimeout(() => {
      if (!pin.window.isDestroyed()) pin.window.close()
    }, 30)
  }

  setPinOpacity(webContentsId: number, pinId: string, opacity: number) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    const nextOpacity = Math.min(1, Math.max(0.4, opacity))
    pin.opacity = nextOpacity
    if (!pin.window.isDestroyed()) pin.window.setOpacity(nextOpacity)
  }

  dispose() {
    this.closeSessionWindows()
    for (const pin of this.pins.values()) {
      if (!pin.window.isDestroyed()) pin.window.destroy()
    }
    this.pins.clear()
  }

  private async captureDisplays(displays: Display[]) {
    const maxWidth = Math.max(
      ...displays.map((display) => Math.ceil(display.bounds.width * display.scaleFactor)),
    )
    const maxHeight = Math.max(
      ...displays.map((display) => Math.ceil(display.bounds.height * display.scaleFactor)),
    )
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: maxWidth, height: maxHeight },
    })
    const frames = new Map<string, CapturedDisplay>()
    displays.forEach((display, index) => {
      const source =
        sources.find((candidate) => candidate.display_id === String(display.id)) ?? sources[index]
      if (!source || source.thumbnail.isEmpty()) return
      frames.set(String(display.id), {
        display,
        image: source.thumbnail,
        dataUrl: source.thumbnail.toDataURL(),
      })
    })
    return frames
  }

  private async captureDisplay(displayId: string): Promise<CapturedDisplay> {
    const display = screen.getAllDisplays().find((candidate) => String(candidate.id) === displayId)
    if (!display) throw new Error('显示器已断开。')
    const frames = await this.captureDisplays([display])
    const frame = frames.get(displayId)
    if (!frame) throw new Error('无法读取显示器画面。')
    return frame
  }

  private createOverlayWindow(sessionId: string, display: Display) {
    const overlayWindow = new BrowserWindow({
      ...display.bounds,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      hasShadow: false,
      icon: resolveApplicationIconPath(),
      webPreferences: this.secureWebPreferences(),
    })
    overlayWindow.setAlwaysOnTop(true, 'screen-saver')
    if (process.platform !== 'win32') overlayWindow.setVisibleOnAllWorkspaces(true)
    this.restrictNavigation(overlayWindow)
    overlayWindow.on('closed', () => {
      if (!this.isClosingSession && this.session?.id === sessionId) this.closeSessionWindows()
    })
    return overlayWindow
  }

  private createPinnedScreenshot(image: NativeImage, format: 'png' | 'jpeg') {
    const preferences = this.settingsService.getApplicationSettings().screenshotPreferences
    const pinId = randomUUID()
    const imageSize = image.getSize()
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const maxWidth = Math.min(720, Math.max(240, display.workArea.width * 0.55))
    const maxHeight = Math.min(560, Math.max(180, display.workArea.height * 0.55))
    const scale = Math.min(1, maxWidth / imageSize.width, maxHeight / imageSize.height)
    const width = Math.max(180, Math.round(imageSize.width * scale))
    const height = Math.max(120, Math.round(imageSize.height * scale))
    const pinnedWindow = new BrowserWindow({
      width,
      height,
      minWidth: 160,
      minHeight: 100,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      alwaysOnTop: true,
      skipTaskbar: false,
      resizable: true,
      hasShadow: true,
      icon: resolveApplicationIconPath(),
      webPreferences: this.secureWebPreferences(),
    })
    pinnedWindow.setAlwaysOnTop(true, 'floating')
    if (process.platform === 'darwin') {
      pinnedWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    }
    pinnedWindow.setOpacity(preferences.pinOpacity)
    this.restrictNavigation(pinnedWindow)
    const encodedImage =
      format === 'jpeg' ? image.toJPEG(preferences.jpegQuality) : image.toPNG()
    const dataUrl = `data:image/${format};base64,${encodedImage.toString('base64')}`
    this.pins.set(pinId, {
      id: pinId,
      dataUrl,
      window: pinnedWindow,
      opacity: preferences.pinOpacity,
      hideToolbar: preferences.hidePinToolbar,
    })
    pinnedWindow.on('closed', () => this.pins.delete(pinId))
    void this.loadRenderer(pinnedWindow, { window: 'screenshot-pin', pinId }).then(() => {
      if (!pinnedWindow.isDestroyed()) pinnedWindow.show()
    })
    return pinId
  }

  private secureWebPreferences(): Electron.WebPreferences {
    return {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: !app.isPackaged,
      backgroundThrottling: false,
    }
  }

  private restrictNavigation(window: BrowserWindow) {
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', (event, url) => {
      if (url !== window.webContents.getURL()) event.preventDefault()
    })
  }

  private loadRenderer(window: BrowserWindow, query: Record<string, string>) {
    const devServerUrl = process.env.VITE_DEV_SERVER_URL
    if (devServerUrl) {
      const url = new URL(devServerUrl)
      Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value))
      return window.loadURL(url.toString())
    }
    return window.loadFile(rendererEntry, { query })
  }

  private requireSession(sessionId: string) {
    if (!this.session || this.session.id !== sessionId) {
      throw new Error('截图会话已结束，请重新开始。')
    }
    return this.session
  }

  private requireOwnedSession(webContentsId: number, sessionId: string) {
    const session = this.requireSession(sessionId)
    if (!session.windowDisplayIds.has(webContentsId)) {
      throw new Error('当前窗口不属于该截图会话。')
    }
    return session
  }

  private requirePin(pinId: string) {
    const pin = this.pins.get(pinId)
    if (!pin || pin.window.isDestroyed()) throw new Error('贴图窗口已关闭。')
    return pin
  }

  private requireOwnedPin(webContentsId: number, pinId: string) {
    const pin = this.requirePin(pinId)
    if (pin.window.webContents.id !== webContentsId) {
      throw new Error('当前窗口无权操作该贴图。')
    }
    return pin
  }

  private completeSession(playSound: boolean) {
    if (playSound) shell.beep()
    const sessionId = this.session?.id
    if (!sessionId) return
    for (const overlayWindow of this.session?.overlayWindows.values() ?? []) {
      if (!overlayWindow.isDestroyed()) overlayWindow.hide()
    }
    // 先让 IPC 成功结果返回渲染进程，再销毁发起调用的遮罩窗口。
    setTimeout(() => {
      if (this.session?.id === sessionId) this.closeSessionWindows()
    }, 30)
  }

  private closeSessionWindows() {
    const session = this.session
    if (!session) return
    this.isClosingSession = true
    for (const overlayWindow of session.overlayWindows.values()) {
      if (!overlayWindow.isDestroyed()) overlayWindow.destroy()
    }
    session.frames.clear()
    session.overlayWindows.clear()
    session.windowDisplayIds.clear()
    this.session = undefined
    this.isClosingSession = false
  }

  private isValidSelection(selection: ScreenshotRectangle, bounds: ScreenshotRectangle) {
    return (
      selection.width >= 8 &&
      selection.height >= 8 &&
      selection.x >= 0 &&
      selection.y >= 0 &&
      selection.x + selection.width <= bounds.width &&
      selection.y + selection.height <= bounds.height
    )
  }

  private toPixelRectangle(
    selection: ScreenshotRectangle,
    scaleX: number,
    scaleY: number,
    imageSize: { width: number; height: number },
  ) {
    const x = Math.max(0, Math.floor(selection.x * scaleX))
    const y = Math.max(0, Math.floor(selection.y * scaleY))
    return {
      x,
      y,
      width: Math.max(1, Math.min(imageSize.width - x, Math.round(selection.width * scaleX))),
      height: Math.max(1, Math.min(imageSize.height - y, Math.round(selection.height * scaleY))),
    }
  }

  private executeFixedCommand(command: string, args: string[]) {
    return new Promise<void>((resolve, reject) => {
      execFile(command, args, { timeout: 5_000, windowsHide: true }, (error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  }

  private formatTimestamp() {
    const now = new Date()
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((value) => String(value).padStart(2, '0'))
      .join('')
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((value) => String(value).padStart(2, '0'))
      .join('')
    return `${date}-${time}`
  }
}
