/**
 * 主窗口与辅助窗口管理。
 * 所有窗口都通过该模块创建，确保导航限制、安全参数与状态恢复保持一致。
 */
import { app, BrowserWindow, nativeTheme, screen, type Rectangle } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  IPC_CHANNELS,
  type ApplicationAppearanceCapabilities,
  type ApplicationUpdateStatus,
  type ApplicationMenuAction,
  type MainWindowCloseAction,
} from '@shared/ipc'
import type { Category, ItemDetail } from '@shared/items'
import type { ReminderAlertPayload } from '@shared/reminders'
import type { ApplicationSettings, ApplicationSettingsSnapshot } from '@shared/settings'
import { resolveThemeBaseColors } from '@shared/theme'
import type { StickyWindowTheme, UpdateStickyWindowInput } from '@shared/stickyWindows'
import { resolveApplicationIconPath } from '../app/icon'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { StickyWindowService } from '../services/stickyWindowService'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rendererEntry = path.join(__dirname, '../dist/index.html')

const REMINDER_ALERT_WIDTH = 440
const REMINDER_ALERT_HEIGHT = 294
const REMINDER_ALERT_MARGIN = 18
const REMINDER_ALERT_GAP = 12
const STICKY_WINDOW_BACKGROUNDS: Record<StickyWindowTheme, string> = {
  yellow: '#fff4bd',
  blue: '#dfeeff',
  green: '#dff4df',
  pink: '#f9e3eb',
  white: '#f3f4f6',
}

/** 新旧默认尺寸仅用于识别尚未被用户手动调整过的便签窗口。 */
const STICKY_WINDOW_DEFAULT_SIZE = { width: 360, height: 300 } as const

const LEGACY_STICKY_WINDOW_DEFAULT_SIZES = [
  { width: 320, height: 260 },
  { width: 480, height: 360 },
] as const

interface ReminderAlertWindow {
  payload: ReminderAlertPayload
  window: BrowserWindow
}

interface WindowDisplayState {
  isAppearanceReady: boolean
  shouldShow: boolean
  showInactive: boolean
  focusWhenShown: boolean
}

function intersectsVisibleArea(bounds: Rectangle, workArea: Rectangle) {
  const intersectionWidth = Math.max(
    0,
    Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
      Math.max(bounds.x, workArea.x),
  )
  const intersectionHeight = Math.max(
    0,
    Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
      Math.max(bounds.y, workArea.y),
  )
  return intersectionWidth >= 80 && intersectionHeight >= 60
}

export class WindowManager {
  private mainWindow: BrowserWindow | undefined
  private quickCaptureWindow: BrowserWindow | undefined
  private categoryManagerWindow: BrowserWindow | undefined
  private readonly stickyWindows = new Map<string, BrowserWindow>()
  private readonly reminderAlertWindows = new Map<string, ReminderAlertWindow>()
  private readonly windowDisplayStates = new Map<number, WindowDisplayState>()
  private readonly stickySaveTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private mainWindowSaveTimer: ReturnType<typeof setTimeout> | undefined
  private isCloseConfirmationPending = false
  private isQuitting = false

  constructor(
    private readonly settingsService: ApplicationSettingsService,
    private readonly stickyWindowService: StickyWindowService,
    private readonly quitApplication: () => void,
  ) {}

  registerDisplayListeners() {
    screen.on('display-removed', this.handleDisplayChange)
    screen.on('display-metrics-changed', this.handleDisplayChange)
    nativeTheme.on('updated', this.handleNativeThemeUpdated)
  }

  createMainWindow() {
    const applicationSettings = this.settingsService.getApplicationSettings()
    // 原生 Mica 必须先读取应用主题，避免窗口创建时短暂使用错误的明暗材质。
    nativeTheme.themeSource = applicationSettings.themePreferences.appearanceMode
    const savedState = this.settingsService.getMainWindowState()
    const defaultBounds = { x: 0, y: 0, width: 1200, height: 760 }
    const restoredBounds = this.ensureVisibleBounds(
      savedState
        ? {
            x: savedState.x,
            y: savedState.y,
            width: savedState.width,
            height: savedState.height,
          }
        : defaultBounds,
      defaultBounds,
    )

    this.mainWindow = this.createWindow(
      {
        ...restoredBounds,
        minWidth: 960,
        minHeight: 640,
      },
      true,
    )
    this.applyApplicationAppearance(applicationSettings)
    this.loadRenderer(this.mainWindow)
    this.mainWindow.on('maximize', this.notifyMainWindowMaximizedState)
    this.mainWindow.on('unmaximize', this.notifyMainWindowMaximizedState)
    if (savedState?.isMaximized) {
      this.mainWindow.once('ready-to-show', () => this.mainWindow?.maximize())
    }
    this.mainWindow.on('move', this.scheduleMainWindowStateSave)
    this.mainWindow.on('resize', this.scheduleMainWindowStateSave)
    this.mainWindow.on('close', (event) => {
      this.saveMainWindowState()
      if (this.isQuitting) return

      event.preventDefault()
      const settings = this.settingsService.getApplicationSettings()
      if (!settings.confirmBeforeClose) {
        this.applyMainWindowCloseBehavior(settings.closeBehavior)
        return
      }

      if (this.isCloseConfirmationPending) return
      this.isCloseConfirmationPending = true
      this.mainWindow?.webContents.send(
        IPC_CHANNELS.windowCloseRequested,
        settings.closeBehavior,
      )
    })
    this.mainWindow.on('closed', () => {
      this.mainWindow = undefined
    })
    return this.mainWindow
  }

  showMainWindow() {
    if (process.platform === 'darwin') app.show()
    if (!this.mainWindow) return this.createMainWindow()
    if (this.mainWindow.isMinimized()) this.mainWindow.restore()
    this.requestWindowShow(this.mainWindow, true)
    return this.mainWindow
  }

  dispatchApplicationMenuAction(action: ApplicationMenuAction) {
    const mainWindow = this.showMainWindow()
    const dispatch = () => {
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IPC_CHANNELS.applicationMenuAction, action)
      }
    }

    if (mainWindow.webContents.isLoading()) {
      mainWindow.webContents.once('did-finish-load', dispatch)
      return
    }
    dispatch()
  }

  /** 同步原生窗口主题与侧边栏材质，确保标题栏和内容外壳使用相同明暗状态。 */
  applyApplicationAppearance(
    settings: Pick<ApplicationSettings, 'themePreferences' | 'translucentSidebar'>,
  ) {
    nativeTheme.themeSource = settings.themePreferences.appearanceMode
    this.applyQuickCaptureBackground()
    this.applyCategoryManagerBackground()
    this.applyTranslucentSidebar(settings.translucentSidebar)
  }

  /** 分类管理窗口的原生底色随主题切换，避免渲染页面切换时短暂露出旧颜色。 */
  private applyCategoryManagerBackground() {
    const categoryManagerWindow = this.categoryManagerWindow
    if (!categoryManagerWindow || categoryManagerWindow.isDestroyed()) return
    categoryManagerWindow.setBackgroundColor(this.resolveApplicationBackgroundColor('canvas'))
  }

  /** 为主窗口应用系统背景材质，内容区域仍由渲染层决定是否不透明。 */
  applyTranslucentSidebar(enabled: boolean) {
    const mainWindow = this.mainWindow
    if (!mainWindow || mainWindow.isDestroyed()) return
    const capabilities = this.getAppearanceCapabilities()
    const shouldEnable =
      enabled &&
      capabilities.supportsTranslucentSidebar &&
      !capabilities.prefersReducedTransparency
    mainWindow.setBackgroundColor(
      shouldEnable ? '#00000000' : this.resolveApplicationBackgroundColor('canvas'),
    )
    if (process.platform === 'win32') {
      mainWindow.setBackgroundMaterial(shouldEnable ? 'mica' : 'none')
      return
    }
    if (process.platform === 'darwin') mainWindow.setVibrancy(shouldEnable ? 'sidebar' : null)
  }

  /** Linux 不启用透明侧边栏，并尊重系统减少透明效果偏好。 */
  getAppearanceCapabilities(): ApplicationAppearanceCapabilities {
    return {
      supportsTranslucentSidebar: process.platform === 'win32' || process.platform === 'darwin',
      prefersReducedTransparency: nativeTheme.prefersReducedTransparency,
    }
  }

  isWindowMaximized(webContentsId: number) {
    return this.getWindowByWebContentsId(webContentsId)?.isMaximized() ?? false
  }

  /** 仅在主题变量完成首帧应用后显示窗口，避免异步设置读取造成明暗闪烁。 */
  markWindowAppearanceReady(webContentsId: number) {
    const displayState = this.windowDisplayStates.get(webContentsId)
    if (!displayState) return
    displayState.isAppearanceReady = true
    const targetWindow = BrowserWindow.getAllWindows().find(
      (window) => window.webContents.id === webContentsId,
    )
    if (targetWindow) this.showWindowIfReady(targetWindow, displayState)
  }

  async controlWindow(
    webContentsId: number,
    action: 'minimize' | 'toggle-maximize' | 'close',
  ) {
    const targetWindow = this.getWindowByWebContentsId(webContentsId)
    if (!targetWindow || targetWindow.isDestroyed()) return
    if (action === 'minimize') targetWindow.minimize()
    if (action === 'close') targetWindow.close()
    if (action === 'toggle-maximize') {
      if (targetWindow.isMaximized()) targetWindow.unmaximize()
      else targetWindow.maximize()
      return targetWindow.isMaximized()
    }
  }

  resolveMainWindowClose(action: MainWindowCloseAction) {
    if (!this.isCloseConfirmationPending) return
    this.isCloseConfirmationPending = false
    if (action === 'cancel') return
    this.applyMainWindowCloseBehavior(action)
  }

  openQuickCapture() {
    if (process.platform === 'darwin') app.show()
    if (this.quickCaptureWindow) {
      this.requestWindowShow(this.quickCaptureWindow, true)
      return
    }

    this.quickCaptureWindow = this.createWindow({
      width: 620,
      height: 300,
      minWidth: 560,
      minHeight: 180,
      maxHeight: 440,
      alwaysOnTop: true,
      skipTaskbar: true,
      backgroundColor: this.resolveApplicationBackgroundColor('surface'),
    })
    this.loadRenderer(this.quickCaptureWindow, { window: 'quick-capture' })
    this.quickCaptureWindow.on('closed', () => {
      this.quickCaptureWindow = undefined
    })
  }

  toggleQuickCapture() {
    if (this.quickCaptureWindow?.isVisible()) {
      this.requestWindowHide(this.quickCaptureWindow)
      return
    }
    this.openQuickCapture()
  }

  hideQuickCapture() {
    if (this.quickCaptureWindow) this.requestWindowHide(this.quickCaptureWindow)
  }

  openCategoryManager() {
    if (process.platform === 'darwin') app.show()
    const existingWindow = this.categoryManagerWindow
    if (existingWindow && !existingWindow.isDestroyed()) {
      if (existingWindow.isMinimized()) existingWindow.restore()
      this.requestWindowShow(existingWindow, true)
      return
    }

    const categoryManagerWindow = this.createWindow({
      width: 920,
      height: 720,
      minWidth: 760,
      minHeight: 660,
      minimizable: false,
      maximizable: false,
      backgroundColor: this.resolveApplicationBackgroundColor('canvas'),
    })
    this.categoryManagerWindow = categoryManagerWindow
    this.loadRenderer(categoryManagerWindow, { window: 'category-manager' })
    categoryManagerWindow.on('maximize', () =>
      this.notifyWindowMaximizedState(categoryManagerWindow),
    )
    categoryManagerWindow.on('unmaximize', () =>
      this.notifyWindowMaximizedState(categoryManagerWindow),
    )
    categoryManagerWindow.on('closed', () => {
      if (this.categoryManagerWindow === categoryManagerWindow) {
        this.categoryManagerWindow = undefined
      }
    })
  }

  openReminderAlert(payload: ReminderAlertPayload) {
    const activeAlert = this.reminderAlertWindows.get(payload.instanceId)
    if (activeAlert && !activeAlert.window.isDestroyed()) {
      activeAlert.payload = payload
      activeAlert.window.webContents.send(IPC_CHANNELS.reminderAlertChanged, payload)
      this.requestWindowShow(activeAlert.window)
      return
    }

    const reminderWindow = this.createWindow(
      {
        width: REMINDER_ALERT_WIDTH,
        height: REMINDER_ALERT_HEIGHT,
        minWidth: REMINDER_ALERT_WIDTH,
        minHeight: REMINDER_ALERT_HEIGHT,
        maxWidth: REMINDER_ALERT_WIDTH,
        maxHeight: REMINDER_ALERT_HEIGHT,
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        transparent: true,
        backgroundColor: '#00000000',
        hasShadow: false,
      },
      false,
      true,
    )
    reminderWindow.setAlwaysOnTop(true, 'floating')
    this.reminderAlertWindows.set(payload.instanceId, {
      payload,
      window: reminderWindow,
    })
    this.repositionReminderAlerts()
    reminderWindow.webContents.once('did-finish-load', () => {
      if (!reminderWindow.isDestroyed()) {
        reminderWindow.webContents.send(IPC_CHANNELS.reminderAlertChanged, payload)
      }
    })
    void this.loadRenderer(reminderWindow, { window: 'reminder-alert' })

    reminderWindow.on('closed', () => {
      if (this.reminderAlertWindows.get(payload.instanceId)?.window === reminderWindow) {
        this.reminderAlertWindows.delete(payload.instanceId)
      }
      this.repositionReminderAlerts()
    })
  }

  getReminderAlertByWebContents(webContentsId: number) {
    for (const alert of this.reminderAlertWindows.values()) {
      if (!alert.window.isDestroyed() && alert.window.webContents.id === webContentsId) {
        return alert.payload
      }
    }
    return null
  }

  closeReminderAlertByWebContents(webContentsId: number) {
    for (const alert of this.reminderAlertWindows.values()) {
      if (!alert.window.isDestroyed() && alert.window.webContents.id === webContentsId) {
        alert.window.close()
        return
      }
    }
  }
  /** 条目归档或删除后，它的提醒浮窗不应继续停留在桌面上。 */
  closeReminderAlertsByItemId(itemId: string) {
    for (const alert of [...this.reminderAlertWindows.values()]) {
      if (alert.payload.itemId === itemId && !alert.window.isDestroyed()) {
        alert.window.close()
      }
    }
  }



  /** 提醒在其他窗口被处理后关闭对应浮窗；跳过发起处理的浮窗，让其自行播放退出动画。 */
  closeReminderAlertByInstanceId(instanceId: string, excludedWebContentsId?: number) {
    const alert = this.reminderAlertWindows.get(instanceId)
    if (
      alert &&
      !alert.window.isDestroyed() &&
      alert.window.webContents.id !== excludedWebContentsId
    ) {
      alert.window.close()
    }
  }

  openSticky(itemId: string) {
    const existingWindow = this.stickyWindows.get(itemId)
    if (existingWindow && !existingWindow.isDestroyed()) {
      if (existingWindow.isMinimized()) existingWindow.restore()
      this.requestWindowShow(existingWindow, true)
      return
    }
    if (existingWindow) this.stickyWindows.delete(itemId)

    const state = this.stickyWindowService.get(itemId)
    /** 保留用户调整过的尺寸，仅升级历史默认尺寸。 */
    const shouldUpgradeDefaultSize = LEGACY_STICKY_WINDOW_DEFAULT_SIZES.some(
      (size) => state.width === size.width && state.height === size.height,
    )
    const restoredBounds = this.ensureVisibleBounds(
      {
        x: state.x ?? 0,
        y: state.y ?? 0,
        width: shouldUpgradeDefaultSize ? STICKY_WINDOW_DEFAULT_SIZE.width : state.width,
        height: shouldUpgradeDefaultSize ? STICKY_WINDOW_DEFAULT_SIZE.height : state.height,
      },
      { x: 0, y: 0, ...STICKY_WINDOW_DEFAULT_SIZE },
      state.x !== null && state.y !== null,
    )
    const stickyWindow = this.createWindow({
      ...restoredBounds,
      minWidth: 220,
      minHeight: 140,
      alwaysOnTop: state.alwaysOnTop,
      opacity: state.opacity,
      skipTaskbar: false,
      backgroundColor: STICKY_WINDOW_BACKGROUNDS[state.theme],
    })
    this.stickyWindows.set(itemId, stickyWindow)
    this.loadRenderer(stickyWindow, { window: 'sticky', itemId, stickyTheme: state.theme })
    this.saveStickyWindowState(itemId, stickyWindow, true)

    stickyWindow.on('move', () => this.scheduleStickyWindowStateSave(itemId, stickyWindow))
    stickyWindow.on('resize', () => this.scheduleStickyWindowStateSave(itemId, stickyWindow))
    stickyWindow.on('close', () => {
      this.saveStickyWindowState(itemId, stickyWindow, this.isQuitting)
    })
    stickyWindow.on('closed', () => {
      const timer = this.stickySaveTimers.get(itemId)
      if (timer) clearTimeout(timer)
      this.stickySaveTimers.delete(itemId)
      if (this.stickyWindows.get(itemId) === stickyWindow) {
        this.stickyWindows.delete(itemId)
      }
    })
  }

  restoreStickyWindows() {
    this.stickyWindowService.listOpen().forEach((state) => this.openSticky(state.itemId))
  }

  closeSticky(itemId: string) {
    this.stickyWindows.get(itemId)?.close()
  }

  updateStickyState(itemId: string, input: UpdateStickyWindowInput) {
    const nextState = this.stickyWindowService.updateAppearance(itemId, input)
    const stickyWindow = this.stickyWindows.get(itemId)
    if (!stickyWindow || stickyWindow.isDestroyed()) return nextState

    if (input.alwaysOnTop !== undefined) {
      stickyWindow.setAlwaysOnTop(input.alwaysOnTop)
    }
    if (input.opacity !== undefined) {
      stickyWindow.setOpacity(input.opacity)
    }
    if (input.theme !== undefined) {
      stickyWindow.setBackgroundColor(STICKY_WINDOW_BACKGROUNDS[input.theme])
    }
    return nextState
  }

  broadcastItemChanged(item: ItemDetail, excludedWebContentsId?: number) {
    this.broadcast(IPC_CHANNELS.itemChanged, item, excludedWebContentsId)
  }

  broadcastItemRemoved(itemId: string, excludedWebContentsId?: number) {
    this.broadcast(IPC_CHANNELS.itemRemoved, itemId, excludedWebContentsId)
  }

  broadcastSettingsChanged(snapshot: ApplicationSettingsSnapshot) {
    this.broadcast(IPC_CHANNELS.applicationSettingsChanged, snapshot)
  }

  broadcastCategoriesChanged(categories: Category[]) {
    this.broadcast(IPC_CHANNELS.categoryChanged, categories)
  }

  /** 提醒数据发生变化（触发、处理、新建等）后通知所有窗口刷新提醒列表。 */
  broadcastRemindersChanged() {
    this.broadcast(IPC_CHANNELS.reminderAgendaChanged, null)
  }

  broadcastApplicationUpdateStatus(status: ApplicationUpdateStatus) {
    this.broadcast(IPC_CHANNELS.applicationUpdateStatusChanged, status)
  }

  synchronizeAfterDataRestore(snapshot: ApplicationSettingsSnapshot) {
    // 强制销毁旧便签，避免关闭事件把恢复前的窗口状态重新写回数据库。
    for (const timer of this.stickySaveTimers.values()) {
      clearTimeout(timer)
    }
    this.stickySaveTimers.clear()
    for (const stickyWindow of this.stickyWindows.values()) {
      if (!stickyWindow.isDestroyed()) stickyWindow.destroy()
    }
    this.stickyWindows.clear()
    for (const alert of this.reminderAlertWindows.values()) {
      if (!alert.window.isDestroyed()) alert.window.destroy()
    }
    this.reminderAlertWindows.clear()
    this.applyApplicationAppearance(snapshot.settings)
    this.broadcastSettingsChanged(snapshot)
    this.broadcast(IPC_CHANNELS.applicationDataRestored, null)
    this.restoreStickyWindows()
  }

  setQuitting() {
    this.isQuitting = true
    this.saveMainWindowState()
    for (const [itemId, stickyWindow] of this.stickyWindows) {
      this.saveStickyWindowState(itemId, stickyWindow, true)
    }
  }

  dispose() {
    screen.removeListener('display-removed', this.handleDisplayChange)
    screen.removeListener('display-metrics-changed', this.handleDisplayChange)
    nativeTheme.removeListener('updated', this.handleNativeThemeUpdated)
    if (this.mainWindowSaveTimer) clearTimeout(this.mainWindowSaveTimer)
    for (const timer of this.stickySaveTimers.values()) clearTimeout(timer)
    this.stickySaveTimers.clear()
    this.windowDisplayStates.clear()
  }

  /** 将系统级最大化变化同步到渲染进程，包括标题栏双击与系统菜单操作。 */
  private readonly notifyMainWindowMaximizedState = () => {
    const mainWindow = this.mainWindow
    if (!mainWindow || mainWindow.isDestroyed()) return
    this.notifyWindowMaximizedState(mainWindow)
  }

  /** ??????????????????????????????? */
  private notifyWindowMaximizedState(targetWindow: BrowserWindow) {
    if (targetWindow.isDestroyed()) return
    targetWindow.webContents.send(
      IPC_CHANNELS.windowMaximizedChanged,
      targetWindow.isMaximized(),
    )
  }

  /** ?? IPC ???????????????????????????? */
  private getWindowByWebContentsId(webContentsId: number) {
    return BrowserWindow.getAllWindows().find(
      (window) => window.webContents.id === webContentsId,
    )
  }

  private readonly scheduleMainWindowStateSave = () => {
    if (this.mainWindowSaveTimer) clearTimeout(this.mainWindowSaveTimer)
    this.mainWindowSaveTimer = setTimeout(() => this.saveMainWindowState(), 300)
  }

  private applyMainWindowCloseBehavior(behavior: 'tray' | 'quit') {
    if (behavior === 'quit') {
      this.quitApplication()
      return
    }
    if (this.mainWindow) this.requestWindowHide(this.mainWindow)
  }

  private saveMainWindowState() {
    const mainWindow = this.mainWindow
    if (!mainWindow || mainWindow.isDestroyed()) return
    const bounds = mainWindow.isMaximized() ? mainWindow.getNormalBounds() : mainWindow.getBounds()
    this.settingsService.saveMainWindowState({
      ...bounds,
      isMaximized: mainWindow.isMaximized(),
    })
  }

  private scheduleStickyWindowStateSave(itemId: string, stickyWindow: BrowserWindow) {
    const activeTimer = this.stickySaveTimers.get(itemId)
    if (activeTimer) clearTimeout(activeTimer)
    this.stickySaveTimers.set(
      itemId,
      setTimeout(() => this.saveStickyWindowState(itemId, stickyWindow, true), 250),
    )
  }

  private saveStickyWindowState(
    itemId: string,
    stickyWindow: BrowserWindow,
    isOpen: boolean,
  ) {
    if (stickyWindow.isDestroyed()) return
    const bounds = stickyWindow.getBounds()
    const display = screen.getDisplayMatching(bounds)
    this.stickyWindowService.saveWindowState(itemId, {
      ...bounds,
      displayId: String(display.id),
      alwaysOnTop: stickyWindow.isAlwaysOnTop(),
      opacity: stickyWindow.getOpacity(),
      isOpen,
    })
  }

  private readonly handleNativeThemeUpdated = () => {
    const settings = this.settingsService.getApplicationSettings()
    this.applyQuickCaptureBackground()
    this.applyCategoryManagerBackground()
    this.applyTranslucentSidebar(settings.translucentSidebar)
    this.broadcast(
      IPC_CHANNELS.applicationAppearanceCapabilitiesChanged,
      this.getAppearanceCapabilities(),
    )
  }

  private readonly handleDisplayChange = () => {
    for (const [itemId, stickyWindow] of this.stickyWindows) {
      const currentBounds = stickyWindow.getBounds()
      const nextBounds = this.ensureVisibleBounds(currentBounds, {
        x: 0,
        y: 0,
        width: 320,
        height: 260,
      })
      if (
        nextBounds.x !== currentBounds.x ||
        nextBounds.y !== currentBounds.y ||
        nextBounds.width !== currentBounds.width ||
        nextBounds.height !== currentBounds.height
      ) {
        stickyWindow.setBounds(nextBounds)
        this.saveStickyWindowState(itemId, stickyWindow, true)
      }
    }
    this.repositionReminderAlerts()
  }

  private repositionReminderAlerts() {
    const workArea = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    const activeWindows = [...this.reminderAlertWindows.values()]
      .map((alert) => alert.window)
      .filter((window) => !window.isDestroyed())
      .reverse()
    const availableHeight = workArea.height - REMINDER_ALERT_MARGIN * 2
    const alertsPerColumn = Math.max(
      1,
      Math.floor(
        (availableHeight + REMINDER_ALERT_GAP) /
          (REMINDER_ALERT_HEIGHT + REMINDER_ALERT_GAP),
      ),
    )

    activeWindows.forEach((window, index) => {
      const columnIndex = Math.floor(index / alertsPerColumn)
      const rowIndex = index % alertsPerColumn
      const x =
        workArea.x +
        workArea.width -
        REMINDER_ALERT_WIDTH -
        REMINDER_ALERT_MARGIN -
        columnIndex * (REMINDER_ALERT_WIDTH + REMINDER_ALERT_GAP)
      const y =
        workArea.y +
        workArea.height -
        REMINDER_ALERT_HEIGHT -
        REMINDER_ALERT_MARGIN -
        rowIndex * (REMINDER_ALERT_HEIGHT + REMINDER_ALERT_GAP)
      window.setPosition(Math.round(x), Math.round(y), false)
    })
  }

  private ensureVisibleBounds(
    requestedBounds: Rectangle,
    fallbackSize: Rectangle,
    useRequestedPosition = true,
  ): Rectangle {
    const displays = screen.getAllDisplays()
    if (
      useRequestedPosition &&
      displays.some((display) => intersectsVisibleArea(requestedBounds, display.workArea))
    ) {
      return requestedBounds
    }

    const workArea = screen.getPrimaryDisplay().workArea
    const width = Math.min(fallbackSize.width, workArea.width)
    const height = Math.min(fallbackSize.height, workArea.height)
    return {
      x: Math.round(workArea.x + (workArea.width - width) / 2),
      y: Math.round(workArea.y + (workArea.height - height) / 2),
      width,
      height,
    }
  }

  private broadcast(channel: string, payload: unknown, excludedWebContentsId?: number) {
    BrowserWindow.getAllWindows().forEach((window) => {
      if (
        !window.isDestroyed() &&
        window.webContents.id !== excludedWebContentsId
      ) {
        window.webContents.send(channel, payload)
      }
    })
  }

  private resolveApplicationBackgroundColor(role: 'canvas' | 'surface') {
    const preferences = this.settingsService.getApplicationSettings().themePreferences
    const isDark = preferences.appearanceMode === 'dark' || (preferences.appearanceMode === 'system' && nativeTheme.shouldUseDarkColors)
    return resolveThemeBaseColors(isDark)[role]
  }
  private applyQuickCaptureBackground() {
    const quickCaptureWindow = this.quickCaptureWindow
    if (!quickCaptureWindow || quickCaptureWindow.isDestroyed()) return
    quickCaptureWindow.setBackgroundColor(this.resolveApplicationBackgroundColor('surface'))
  }

  private requestWindowShow(targetWindow: BrowserWindow, focusWhenShown = false) {
    const displayState = this.windowDisplayStates.get(targetWindow.webContents.id)
    if (!displayState) {
      targetWindow.show()
      if (focusWhenShown) targetWindow.focus()
      return
    }
    displayState.shouldShow = true
    displayState.focusWhenShown ||= focusWhenShown
    this.showWindowIfReady(targetWindow, displayState)
  }

  private requestWindowHide(targetWindow: BrowserWindow) {
    const displayState = this.windowDisplayStates.get(targetWindow.webContents.id)
    if (displayState) {
      displayState.shouldShow = false
      displayState.focusWhenShown = false
    }
    targetWindow.hide()
  }

  private showWindowIfReady(targetWindow: BrowserWindow, displayState: WindowDisplayState) {
    if (!displayState.shouldShow || !displayState.isAppearanceReady || targetWindow.isDestroyed()) {
      return
    }
    if (displayState.showInactive) targetWindow.showInactive()
    else targetWindow.show()
    if (displayState.focusWhenShown) targetWindow.focus()
    displayState.focusWhenShown = false
  }

  private createWindow(
    options: Electron.BrowserWindowConstructorOptions,
    useNativeMacOSTitleBar = false,
    showInactive = false,
  ) {
    const platformWindowOptions: Electron.BrowserWindowConstructorOptions =
      process.platform === 'darwin' && useNativeMacOSTitleBar
        ? {
            frame: true,
            titleBarStyle: 'hiddenInset',
            trafficLightPosition: { x: 18, y: 19 },
          }
        : { frame: false }
    const window = new BrowserWindow({
      show: false,
      backgroundColor: '#f7f9fd',
      icon: resolveApplicationIconPath(),
      ...options,
      ...platformWindowOptions,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        // 正式安装包关闭开发者工具，开发环境仍保留必要的调试能力。
        devTools: !app.isPackaged,
      },
    })

    const webContentsId = window.webContents.id
    const displayState: WindowDisplayState = {
      isAppearanceReady: false,
      shouldShow: true,
      showInactive,
      focusWhenShown: !showInactive,
    }
    this.windowDisplayStates.set(webContentsId, displayState)
    window.webContents.on('did-start-loading', () => {
      const activeState = this.windowDisplayStates.get(webContentsId)
      if (!activeState) return
      if (window.isVisible()) activeState.focusWhenShown = window.isFocused()
      activeState.isAppearanceReady = false
      if (window.isVisible()) window.hide()
    })
    window.on('closed', () => {
      this.windowDisplayStates.delete(webContentsId)
    })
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
