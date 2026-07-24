/**
 * 主窗口与辅助窗口管理。
 * 所有窗口都通过该模块创建，确保导航限制和安全参数保持一致。
 */
import { BrowserWindow } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveApplicationIconPath } from '../app/icon'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rendererEntry = path.join(__dirname, '../dist/index.html')

export class WindowManager {
  private mainWindow: BrowserWindow | undefined
  private quickCaptureWindow: BrowserWindow | undefined
  private stickyPreviewWindow: BrowserWindow | undefined
  private isQuitting = false

  createMainWindow() {
    this.mainWindow = this.createWindow({ width: 1200, height: 760, minWidth: 960, minHeight: 640 })
    this.loadRenderer(this.mainWindow)
    this.mainWindow.on('close', (event) => {
      if (!this.isQuitting) {
        event.preventDefault()
        this.mainWindow?.hide()
      }
    })
    this.mainWindow.on('closed', () => { this.mainWindow = undefined })
    return this.mainWindow
  }

  showMainWindow() {
    if (!this.mainWindow) return this.createMainWindow()
    if (this.mainWindow.isMinimized()) this.mainWindow.restore()
    this.mainWindow.show()
    this.mainWindow.focus()
    return this.mainWindow
  }

  async controlMainWindow(action: 'minimize' | 'toggle-maximize' | 'close') {
    const targetWindow = this.mainWindow
    if (!targetWindow) return
    if (action === 'minimize') targetWindow.minimize()
    if (action === 'close') targetWindow.close()
    if (action === 'toggle-maximize') {
      if (targetWindow.isMaximized()) targetWindow.unmaximize()
      else targetWindow.maximize()
      return targetWindow.isMaximized()
    }
  }

  openQuickCapture() {
    if (this.quickCaptureWindow) {
      this.quickCaptureWindow.show()
      this.quickCaptureWindow.focus()
      return
    }

    this.quickCaptureWindow = this.createWindow({ width: 600, height: 240, minWidth: 560, minHeight: 160, alwaysOnTop: true })
    this.loadRenderer(this.quickCaptureWindow, { window: 'quick-capture' })
    this.quickCaptureWindow.on('closed', () => { this.quickCaptureWindow = undefined })
  }

  openStickyPreview() {
    if (this.stickyPreviewWindow) {
      this.stickyPreviewWindow.show()
      this.stickyPreviewWindow.focus()
      return
    }

    this.stickyPreviewWindow = this.createWindow({ width: 320, height: 240, minWidth: 220, minHeight: 140, alwaysOnTop: true })
    this.loadRenderer(this.stickyPreviewWindow, { window: 'sticky-preview' })
    this.stickyPreviewWindow.on('closed', () => { this.stickyPreviewWindow = undefined })
  }

  setQuitting() { this.isQuitting = true }

  private createWindow(options: Electron.BrowserWindowConstructorOptions) {
    const window = new BrowserWindow({
      ...options,
      frame: false,
      show: false,
      backgroundColor: '#f7f9fd',
      icon: resolveApplicationIconPath(),
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    })

    window.once('ready-to-show', () => window.show())
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', (event, url) => {
      if (url !== window.webContents.getURL()) event.preventDefault()
    })
    return window
  }

  private loadRenderer(window: BrowserWindow, query: Record<string, string> = {}) {
    const devServerUrl = process.env.VITE_DEV_SERVER_URL
    if (devServerUrl) {
      const url = new URL(devServerUrl)
      Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value))
      return window.loadURL(url.toString())
    }
    return window.loadFile(rendererEntry, { query })
  }
}



