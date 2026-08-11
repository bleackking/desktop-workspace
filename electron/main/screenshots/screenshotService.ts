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
  type Point,
  type Rectangle,
} from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import type {
  LongScreenshotFrame,
  LongScreenshotInput,
  LongScreenshotStepResult,
  PinnedScreenshotMovePhase,
  PinnedScreenshotView,
  PinnedScreenshotRotation,
  PinnedScreenshotTransformAction,
  PinnedScreenshotZoomDirection,
  ScreenshotOutputInput,
  ScreenshotOutputResult,
  ScreenshotRecognitionTarget,
  ScreenshotRectangle,
  ScreenshotSessionView,
  ScreenshotStartResult,
} from '@shared/screenshot'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import { resolveApplicationIconPath } from '../app/icon'
import {
  detectWindowsTopLevelWindowBounds,
  type WindowsRecognitionBounds,
} from './windowsTopLevelWindowDetector'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const screenshotRendererEntry = path.join(__dirname, '../dist/screenshot.html')
const MAX_OUTPUT_BYTES = 200 * 1024 * 1024
const MAX_PIN_COUNT = 12
const PIN_SHADOW_MARGIN = 8
const PIN_SHADOW_SIZE = PIN_SHADOW_MARGIN * 2

interface CapturedDisplay {
  display: Display
  image: NativeImage
  dataUrl?: string
}

interface ScreenshotSession {
  id: string
  frames: Map<string, CapturedDisplay>
  overlayWindows: Map<string, BrowserWindow>
  windowDisplayIds: Map<number, string>
  recognitionTargets: Map<string, ScreenshotRecognitionTarget[]>
  activeDisplayId: string
  longCapture?: LongScreenshotInput
}

interface PinnedScreenshot {
  id: string
  dataUrl: string
  window: BrowserWindow
  moveOutlineWindow: BrowserWindow
  aspectRatio: number
  scale: number
  baseRenderScale: number
  renderSize: {
    width: number
    height: number
  }
  opacity: number
  hideToolbar: boolean
  rotation: PinnedScreenshotRotation
  flipHorizontal: boolean
  flipVertical: boolean
  clickThrough: boolean
  nativeResizeSuspended: boolean
  dragState?: {
    cursor: Point
    bounds: Rectangle
  }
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
      // 窗口边界探测需要冷启动系统能力，不应阻塞截图画面采集和遮罩窗口加载。
      const recognitionBoundsPromise = detectWindowsTopLevelWindowBounds()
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
        recognitionTargets: this.createRecognitionTargets(displays, []),
        activeDisplayId,
      }
      this.session = session

      void recognitionBoundsPromise.then((windowsRecognitionBounds) => {
        this.updateRecognitionTargets(session, displays, windowsRecognitionBounds)
      })

      await Promise.all(
        [...frames.values()]
          .sort((left, right) => {
            const leftPriority = String(left.display.id) === activeDisplayId ? 0 : 1
            const rightPriority = String(right.display.id) === activeDisplayId ? 0 : 1
            return leftPriority - rightPriority
          })
          .map(async (frame) => {
            const displayId = String(frame.display.id)
            const overlayWindow = this.createOverlayWindow(session.id, frame.display)
            session.overlayWindows.set(displayId, overlayWindow)
            session.windowDisplayIds.set(overlayWindow.webContents.id, displayId)
            await this.loadRenderer(overlayWindow, {
              window: 'screenshot',
              sessionId: session.id,
              displayId,
            })
            if (overlayWindow.isDestroyed() || this.session?.id !== session.id) return
            if (displayId === activeDisplayId) {
              overlayWindow.show()
              overlayWindow.focus()
            } else {
              overlayWindow.showInactive()
            }
          }),
      )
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
    const displayBounds = frame.display.bounds
    const displayWorkArea = frame.display.workArea
    frame.dataUrl ??= frame.image.toDataURL()
    return {
      sessionId,
      displayId,
      displayBounds,
      displayWorkArea: {
        x: displayWorkArea.x - displayBounds.x,
        y: displayWorkArea.y - displayBounds.y,
        width: displayWorkArea.width,
        height: displayWorkArea.height,
      },
      imageDataUrl: frame.dataUrl,
      imageSize,
      recognitionTargets: session.recognitionTargets.get(displayId) ?? [],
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
        const pinId = this.createPinnedScreenshot(
          image,
          input.pixelRatio,
          input.isLongScreenshot,
        )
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

  copyPixelColor(webContentsId: number, sessionId: string, color: string) {
    this.requireOwnedSession(webContentsId, sessionId)
    clipboard.writeText(color.toUpperCase())
  }

  getPinView(webContentsId: number, pinId: string): PinnedScreenshotView {
    const pin = this.requirePin(pinId)
    if (pin.window.webContents.id !== webContentsId) {
      throw new Error('当前窗口无权读取该贴图。')
    }
    return this.toPinView(pin)
  }

  closePin(webContentsId: number, pinId: string) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    if (pin.window.isDestroyed()) return
    this.hidePinMoveOutline(pin)
    pin.dragState = undefined
    pin.window.hide()
    setTimeout(() => {
      if (!pin.window.isDestroyed()) pin.window.close()
    }, 30)
  }

  hidePin(webContentsId: number, pinId: string) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    this.hidePinMoveOutline(pin)
    pin.dragState = undefined
    if (!pin.window.isDestroyed()) pin.window.hide()
  }

  setPinOpacity(webContentsId: number, pinId: string, opacity: number) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    const nextOpacity = Math.min(1, Math.max(0.1, opacity))
    pin.opacity = nextOpacity
  }

  zoomPin(
    webContentsId: number,
    pinId: string,
    direction: PinnedScreenshotZoomDirection,
  ) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    const bounds = pin.window.getBounds()
    const isQuarterTurn = pin.rotation === 90 || pin.rotation === 270
    const initialWidth = isQuarterTurn
      ? pin.renderSize.height
      : pin.renderSize.width
    const initialHeight = isQuarterTurn
      ? pin.renderSize.width
      : pin.renderSize.height
    const contentWidth = Math.max(1, bounds.width - PIN_SHADOW_SIZE)
    const contentHeight = Math.max(1, bounds.height - PIN_SHADOW_SIZE)
    const measuredScale = Math.sqrt(
      (contentWidth * contentHeight) / (initialWidth * initialHeight),
    )
    const currentScale =
      Math.abs(measuredScale - pin.scale) <= 0.02 ? pin.scale : measuredScale
    let requestedScale = currentScale * (direction === 'in' ? 1.1 : 1 / 1.1)
    const crossesOriginalSize =
      (currentScale < 1 && requestedScale >= 1) ||
      (currentScale > 1 && requestedScale <= 1)
    if (crossesOriginalSize || Math.abs(requestedScale - 1) <= 0.02) {
      requestedScale = 1
    }
    const scale = Math.min(10, Math.max(0.1, requestedScale))
    const reachedSizeLimit =
      (direction === 'out' && currentScale <= 0.1) ||
      (direction === 'in' && currentScale >= 10)
    if (reachedSizeLimit) return this.toPinView(pin)
    const width = Math.max(1, Math.ceil(initialWidth * scale)) + PIN_SHADOW_SIZE
    const height = Math.max(1, Math.ceil(initialHeight * scale)) + PIN_SHADOW_SIZE
    if (width === bounds.width && height === bounds.height) {
      pin.scale = scale
      return this.toPinView(pin)
    }
    const shouldSuspendNativeResize =
      process.platform === 'win32' && (contentWidth < 180 || contentHeight < 120)
    // Windows 原生缩放边框存在系统最小尺寸，小尺寸阶段暂时关闭以保证可缩放至 10%。
    if (shouldSuspendNativeResize && !pin.nativeResizeSuspended) {
      pin.window.setResizable(false)
      pin.nativeResizeSuspended = true
    }
    pin.window.setBounds({
      x: bounds.x,
      y: bounds.y,
      width,
      height,
    })
    if (!shouldSuspendNativeResize && pin.nativeResizeSuspended) {
      pin.window.setResizable(true)
      pin.nativeResizeSuspended = false
    }
    pin.scale = scale
    return this.toPinView(pin)
  }

  movePin(
    webContentsId: number,
    pinId: string,
    phase: PinnedScreenshotMovePhase,
  ) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    if (pin.window.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    if (phase === 'start') {
      const bounds = pin.window.getBounds()
      pin.dragState = {
        cursor,
        bounds,
      }
      this.showPinMoveOutline(pin, bounds)
      return
    }
    if (!pin.dragState) return
    const { bounds } = pin.dragState
    const nextX = bounds.x + cursor.x - pin.dragState.cursor.x
    const nextY = bounds.y + cursor.y - pin.dragState.cursor.y
    if (phase === 'update') {
      this.movePinOutline(pin, nextX, nextY)
      return
    }
    // 松开后只提交最终坐标，原贴图在拖动期间不参与重绘或尺寸计算。
    this.hidePinMoveOutline(pin)
    pin.window.setPosition(nextX, nextY, false)
    pin.dragState = undefined
  }

  transformPin(
    webContentsId: number,
    pinId: string,
    action: PinnedScreenshotTransformAction,
  ) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    const wasQuarterTurn = pin.rotation === 90 || pin.rotation === 270
    if (action === 'flip-horizontal') pin.flipHorizontal = !pin.flipHorizontal
    if (action === 'flip-vertical') pin.flipVertical = !pin.flipVertical
    if (action === 'reset') {
      pin.rotation = 0
      pin.flipHorizontal = false
      pin.flipVertical = false
      if (wasQuarterTurn) this.swapPinWindowAxes(pin.window)
    }
    if (action === 'rotate-clockwise' || action === 'rotate-counterclockwise') {
      const rotationStep = action === 'rotate-clockwise' ? 90 : 270
      pin.rotation = ((pin.rotation + rotationStep) % 360) as PinnedScreenshotRotation
      this.swapPinWindowAxes(pin.window)
    }
    this.updatePinWindowAspectRatio(pin)
    return this.toPinView(pin)
  }

  setPinClickThrough(webContentsId: number, pinId: string, enabled: boolean) {
    const pin = this.requireOwnedPin(webContentsId, pinId)
    pin.clickThrough = enabled
    pin.window.setIgnoreMouseEvents(enabled, { forward: true })
    return this.toPinView(pin)
  }

  restoreAllPins() {
    for (const pin of this.pins.values()) {
      if (pin.window.isDestroyed()) continue
      pin.clickThrough = false
      pin.window.setIgnoreMouseEvents(false)
      pin.window.showInactive()
    }
  }

  dispose() {
    this.closeSessionWindows()
    for (const pin of this.pins.values()) {
      if (!pin.window.isDestroyed()) pin.window.destroy()
    }
    this.pins.clear()
  }

  private async captureDisplays(displays: Display[]) {
    const frames = new Map<string, CapturedDisplay>()
    const systemDisplays = screen.getAllDisplays()
    const thumbnailSize = displays.reduce(
      (size, display) => ({
        width: Math.max(
          size.width,
          Math.round(display.bounds.width * display.scaleFactor),
        ),
        height: Math.max(
          size.height,
          Math.round(display.bounds.height * display.scaleFactor),
        ),
      }),
      { width: 1, height: 1 },
    )
    // 一次调用会返回全部屏幕来源，避免多显示器场景重复采集所有屏幕。
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize,
    })

    displays.forEach((display) => {
      const sourceByDisplayId = sources.find(
        (candidate) => candidate.display_id === String(display.id),
      )
      const displayIndex = systemDisplays.findIndex(
        (candidate) => candidate.id === display.id,
      )
      // 部分平台不提供 display_id，仅在来源数量完整时按系统显示器顺序降级匹配。
      const source =
        sourceByDisplayId ??
        (sources.length === systemDisplays.length && displayIndex >= 0
          ? sources[displayIndex]
          : undefined)
      if (!source || source.thumbnail.isEmpty()) return
      frames.set(String(display.id), {
        display,
        image: source.thumbnail,
      })
    })
    return frames
  }

  private updateRecognitionTargets(
    session: ScreenshotSession,
    displays: Display[],
    windowsRecognitionBounds: WindowsRecognitionBounds[],
  ) {
    if (this.session?.id !== session.id) return
    session.recognitionTargets = this.createRecognitionTargets(
      displays,
      windowsRecognitionBounds,
    )
    for (const [displayId, overlayWindow] of session.overlayWindows) {
      if (overlayWindow.isDestroyed()) continue
      overlayWindow.webContents.send(IPC_CHANNELS.screenshotRecognitionTargetsChanged, {
        sessionId: session.id,
        displayId,
        recognitionTargets: session.recognitionTargets.get(displayId) ?? [],
      })
    }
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
      fullscreenable: true,
      hasShadow: false,
      icon: resolveApplicationIconPath(),
      webPreferences: this.secureWebPreferences(),
    })
    // 普通无边框窗口仍可能被系统任务栏覆盖，必须进入系统全屏才能避免任务栏重复。
    overlayWindow.setBounds(display.bounds)
    if (process.platform === 'darwin') overlayWindow.setSimpleFullScreen(true)
    else overlayWindow.setFullScreen(true)
    overlayWindow.setAlwaysOnTop(true, 'screen-saver')
    if (process.platform !== 'win32') overlayWindow.setVisibleOnAllWorkspaces(true)
    this.restrictNavigation(overlayWindow)
    overlayWindow.on('closed', () => {
      if (!this.isClosingSession && this.session?.id === sessionId) this.closeSessionWindows()
    })
    return overlayWindow
  }

  private createPinnedScreenshot(
    image: NativeImage,
    pixelRatio: number,
    isLongScreenshot: boolean,
  ) {
    const preferences = this.settingsService.getApplicationSettings().screenshotPreferences
    const pinId = randomUUID()
    const imageSize = image.getSize()
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const logicalImageWidth = imageSize.width / pixelRatio
    const logicalImageHeight = imageSize.height / pixelRatio
    const maxWidth = Math.min(720, Math.max(240, display.workArea.width * 0.55))
    const maxHeight = Math.min(560, Math.max(180, display.workArea.height * 0.55))
    const scale = isLongScreenshot
      ? Math.min(1, maxWidth / logicalImageWidth, maxHeight / logicalImageHeight)
      : 1
    const renderSize = {
      width: logicalImageWidth * scale,
      height: logicalImageHeight * scale,
    }
    const contentWidth = Math.max(1, Math.ceil(renderSize.width))
    const contentHeight = Math.max(1, Math.ceil(renderSize.height))
    const width = contentWidth + PIN_SHADOW_SIZE
    const height = contentHeight + PIN_SHADOW_SIZE
    const aspectRatio = renderSize.width / renderSize.height
    const nativeResizeSuspended =
      process.platform === 'win32' && (contentWidth < 180 || contentHeight < 120)
    const pinnedWindow = new BrowserWindow({
      width,
      height,
      minWidth: Math.max(1, Math.round(contentWidth * 0.1)) + PIN_SHADOW_SIZE,
      minHeight: Math.max(1, Math.round(contentHeight * 0.1)) + PIN_SHADOW_SIZE,
      maxWidth: Math.round(contentWidth * 10) + PIN_SHADOW_SIZE,
      maxHeight: Math.round(contentHeight * 10) + PIN_SHADOW_SIZE,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      alwaysOnTop: true,
      skipTaskbar: false,
      resizable: !nativeResizeSuspended,
      hasShadow: false,
      icon: resolveApplicationIconPath(),
      webPreferences: this.secureWebPreferences(),
    })
    const moveOutlineWindow = this.createPinMoveOutlineWindow()
    pinnedWindow.setAspectRatio(aspectRatio, {
      width: PIN_SHADOW_SIZE,
      height: PIN_SHADOW_SIZE,
    })
    pinnedWindow.setAlwaysOnTop(true, 'floating')
    if (process.platform === 'darwin') {
      pinnedWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    }
    this.restrictNavigation(pinnedWindow)
    const dataUrl = `data:image/png;base64,${image.toPNG().toString('base64')}`
    this.pins.set(pinId, {
      id: pinId,
      dataUrl,
      window: pinnedWindow,
      moveOutlineWindow,
      aspectRatio,
      scale: 1,
      baseRenderScale: scale,
      renderSize,
      opacity: preferences.pinOpacity,
      hideToolbar: preferences.hidePinToolbar,
      rotation: 0,
      flipHorizontal: false,
      flipVertical: false,
      clickThrough: false,
      nativeResizeSuspended,
    })
    pinnedWindow.on('closed', () => {
      if (!moveOutlineWindow.isDestroyed()) moveOutlineWindow.destroy()
      this.pins.delete(pinId)
    })
    void this.loadRenderer(pinnedWindow, { window: 'screenshot-pin', pinId }).then(() => {
      if (!pinnedWindow.isDestroyed()) pinnedWindow.show()
    })
    return pinId
  }

  private createPinMoveOutlineWindow() {
    const outlineWindow = new BrowserWindow({
      width: 1,
      height: 1,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      hasShadow: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        devTools: false,
        backgroundThrottling: false,
      },
    })
    outlineWindow.setIgnoreMouseEvents(true)
    outlineWindow.setAlwaysOnTop(true, 'floating')
    if (process.platform === 'darwin') {
      outlineWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    }
    this.restrictNavigation(outlineWindow)
    const outlineDocument = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src 'unsafe-inline'"
    />
    <style>
      html,
      body {
        width: 100%;
        height: 100%;
        margin: 0;
        overflow: hidden;
        background: transparent;
      }
      body {
        box-sizing: border-box;
        border: 1px solid rgb(248 250 252 / 96%);
        box-shadow: inset 0 0 0 1px rgb(15 23 42 / 68%);
      }
    </style>
  </head>
  <body></body>
</html>`
    void outlineWindow
      .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(outlineDocument)}`)
      .catch(() => {
        if (!outlineWindow.isDestroyed()) outlineWindow.destroy()
      })
    return outlineWindow
  }

  private showPinMoveOutline(pin: PinnedScreenshot, bounds: Rectangle) {
    const outlineWindow = pin.moveOutlineWindow
    if (outlineWindow.isDestroyed()) return
    outlineWindow.setBounds({
      x: bounds.x + PIN_SHADOW_MARGIN,
      y: bounds.y + PIN_SHADOW_MARGIN,
      width: Math.max(1, bounds.width - PIN_SHADOW_SIZE),
      height: Math.max(1, bounds.height - PIN_SHADOW_SIZE),
    })
    outlineWindow.showInactive()
    outlineWindow.moveTop()
  }

  private movePinOutline(pin: PinnedScreenshot, x: number, y: number) {
    const outlineWindow = pin.moveOutlineWindow
    if (outlineWindow.isDestroyed()) return
    outlineWindow.setPosition(
      x + PIN_SHADOW_MARGIN,
      y + PIN_SHADOW_MARGIN,
      false,
    )
  }

  private hidePinMoveOutline(pin: PinnedScreenshot) {
    if (!pin.moveOutlineWindow.isDestroyed()) pin.moveOutlineWindow.hide()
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
      const url = new URL('screenshot.html', devServerUrl)
      Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value))
      return window.loadURL(url.toString())
    }
    return window.loadFile(screenshotRendererEntry, { query })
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

  private toPinView(pin: PinnedScreenshot): PinnedScreenshotView {
    return {
      pinId: pin.id,
      imageDataUrl: pin.dataUrl,
      scale: pin.scale,
      baseRenderScale: pin.baseRenderScale,
      renderSize: pin.renderSize,
      opacity: pin.opacity,
      hideToolbar: pin.hideToolbar,
      rotation: pin.rotation,
      flipHorizontal: pin.flipHorizontal,
      flipVertical: pin.flipVertical,
      clickThrough: pin.clickThrough,
    }
  }

  private swapPinWindowAxes(window: BrowserWindow) {
    if (window.isDestroyed()) return
    const bounds = window.getBounds()
    window.setBounds({
      x: Math.round(bounds.x + (bounds.width - bounds.height) / 2),
      y: Math.round(bounds.y + (bounds.height - bounds.width) / 2),
      width: bounds.height,
      height: bounds.width,
    })
  }

  private updatePinWindowAspectRatio(pin: PinnedScreenshot) {
    if (pin.window.isDestroyed()) return
    const isQuarterTurn = pin.rotation === 90 || pin.rotation === 270
    const width = isQuarterTurn ? pin.renderSize.height : pin.renderSize.width
    const height = isQuarterTurn ? pin.renderSize.width : pin.renderSize.height
    pin.window.setMinimumSize(
      Math.max(1, Math.round(width * 0.1)) + PIN_SHADOW_SIZE,
      Math.max(1, Math.round(height * 0.1)) + PIN_SHADOW_SIZE,
    )
    pin.window.setMaximumSize(
      Math.round(width * 10) + PIN_SHADOW_SIZE,
      Math.round(height * 10) + PIN_SHADOW_SIZE,
    )
    pin.window.setAspectRatio(isQuarterTurn ? 1 / pin.aspectRatio : pin.aspectRatio, {
      width: PIN_SHADOW_SIZE,
      height: PIN_SHADOW_SIZE,
    )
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
    session.recognitionTargets.clear()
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

  private createRecognitionTargets(
    displays: Display[],
    windowsRecognitionBounds: WindowsRecognitionBounds[],
  ) {
    const targetsByDisplay = new Map<string, ScreenshotRecognitionTarget[]>()
    for (const display of displays) {
      const targets: ScreenshotRecognitionTarget[] = []
      const displayRight = display.bounds.x + display.bounds.width
      const displayBottom = display.bounds.y + display.bounds.height
      const taskbarBounds = windowsRecognitionBounds
        .flatMap((target, zOrderIndex) => {
          if (target.kind !== 'taskbar') return []
          const left = Math.max(display.bounds.x, target.bounds.x)
          const top = Math.max(display.bounds.y, target.bounds.y)
          const right = Math.min(displayRight, target.bounds.x + target.bounds.width)
          const bottom = Math.min(displayBottom, target.bounds.y + target.bounds.height)
          if (right - left < 8 || bottom - top < 8) return []
          return [
            {
              bounds: { x: left, y: top, width: right - left, height: bottom - top },
              zOrderIndex,
            },
          ]
        })

      windowsRecognitionBounds.forEach((target, index) => {
        let left = Math.max(display.bounds.x, target.bounds.x)
        let top = Math.max(display.bounds.y, target.bounds.y)
        let right = Math.min(displayRight, target.bounds.x + target.bounds.width)
        let bottom = Math.min(displayBottom, target.bounds.y + target.bounds.height)
        const visibleTaskbars = taskbarBounds.filter(
          (taskbar) => taskbar.zOrderIndex < index,
        )

        if (target.kind === 'window' && visibleTaskbars.length > 0) {
          // 最大化窗口的系统边界可能越过可见工作区，先按 Electron 工作区消除任务栏像素。
          left = Math.max(left, display.workArea.x)
          top = Math.max(top, display.workArea.y)
          right = Math.min(right, display.workArea.x + display.workArea.width)
          bottom = Math.min(bottom, display.workArea.y + display.workArea.height)

          // 再以实际任务栏边界兜底，避免混合缩放时工作区换算产生一像素取整误差。
          for (const { bounds: taskbar } of visibleTaskbars) {
            if (taskbar.width >= taskbar.height) {
              const topDistance = Math.abs(taskbar.y - display.bounds.y)
              const bottomDistance = Math.abs(displayBottom - taskbar.y - taskbar.height)
              if (Math.min(topDistance, bottomDistance) > 4) continue
              if (topDistance <= bottomDistance) top = Math.max(top, taskbar.y + taskbar.height)
              else bottom = Math.min(bottom, taskbar.y)
              continue
            }

            const leftDistance = Math.abs(taskbar.x - display.bounds.x)
            const rightDistance = Math.abs(displayRight - taskbar.x - taskbar.width)
            if (Math.min(leftDistance, rightDistance) > 4) continue
            if (leftDistance <= rightDistance) left = Math.max(left, taskbar.x + taskbar.width)
            else right = Math.min(right, taskbar.x)
          }
        }

        if (right - left < 8 || bottom - top < 8) return
        const bounds = {
          x: left - display.bounds.x,
          y: top - display.bounds.y,
          width: right - left,
          height: bottom - top,
        }
        const isDuplicate = targets.some(
          (existing) =>
            existing.kind === target.kind &&
            existing.bounds.x === bounds.x &&
            existing.bounds.y === bounds.y &&
            existing.bounds.width === bounds.width &&
            existing.bounds.height === bounds.height,
        )
        if (isDuplicate) return
        targets.push({ id: `${target.kind}-${index}`, kind: target.kind, bounds })
      })
      // 任务栏在视觉上属于独立系统区域，应优先于可能覆盖其坐标的最大化窗口命中。
      targets.sort((left, right) => {
        if (left.kind === right.kind) return 0
        return left.kind === 'taskbar' ? -1 : 1
      })
      targets.push({
        id: `screen-${display.id}`,
        kind: 'screen',
        bounds: {
          x: 0,
          y: 0,
          width: display.bounds.width,
          height: display.bounds.height,
        },
      })
      targetsByDisplay.set(String(display.id), targets)
    }
    return targetsByDisplay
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
