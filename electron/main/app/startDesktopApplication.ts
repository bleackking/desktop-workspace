/**
 * Electron 应用启动编排。
 * 在业务窗口创建前完成单实例、数据库迁移和系统入口的初始化。
 */
import { app, dialog, Notification, type Tray } from 'electron'
import { SqliteDatabase } from '../database/sqliteDatabase'
import { registerIpcHandlers } from '../ipc/registerIpcHandlers'
import { createReminderNotifier } from '../notifications/reminderNotifier'
import { ItemRepository } from '../repositories/itemRepository'
import { ReminderRepository } from '../repositories/reminderRepository'
import { SettingRepository } from '../repositories/settingRepository'
import { StickyWindowRepository } from '../repositories/stickyWindowRepository'
import { ReminderScheduler } from '../reminders/reminderScheduler'
import { ApplicationSettingsService } from '../services/applicationSettingsService'
import { ItemService } from '../services/itemService'
import { ReminderService } from '../services/reminderService'
import { StickyWindowService } from '../services/stickyWindowService'
import { WindowManager } from '../windows/windowManager'
import { createTray } from './tray'

const DEFAULT_QUICK_CAPTURE_SHORTCUT =
  process.platform === 'darwin' ? 'Command+Option+Space' : 'Control+Alt+Space'
const WINDOWS_APP_USER_MODEL_ID = 'com.desktop.workspace'

/** 保持托盘实例的强引用，避免被垃圾回收后从系统通知区域消失。 */
let tray: Tray | undefined

export function startDesktopApplication() {
  const lockAcquired = app.requestSingleInstanceLock()
  if (!lockAcquired) {
    app.quit()
    return
  }

  if (process.platform === 'win32') app.setAppUserModelId(WINDOWS_APP_USER_MODEL_ID)

  const database = new SqliteDatabase()
  let reminderScheduler: ReminderScheduler | undefined
  let settingsService: ApplicationSettingsService | undefined
  let windowManager: WindowManager | undefined
  let isQuitting = false

  app.on('second-instance', () => windowManager?.showMainWindow())

  app.whenReady().then(() => {
    try {
      database.initialize(app.getPath('userData'))
    } catch (error) {
      // 迁移失败时不打开业务窗口，避免未知结构继续被写入。
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('[Desktop Workspace] 本地数据库初始化失败：', error)
      dialog.showErrorBox(
        '本地数据库启动失败',
        `无法完成本地数据迁移，应用未进入读写模式。\n\n错误详情：${errorMessage}`,
      )
      return
    }

    const connection = database.getConnection()
    const itemService = new ItemService(new ItemRepository(connection))
    const reminderService = new ReminderService(new ReminderRepository(connection))
    const stickyWindowService = new StickyWindowService(
      new StickyWindowRepository(connection),
    )
    settingsService = new ApplicationSettingsService(
      new SettingRepository(connection),
      DEFAULT_QUICK_CAPTURE_SHORTCUT,
      () => windowManager?.toggleQuickCapture(),
    )
    windowManager = new WindowManager(
      settingsService,
      stickyWindowService,
      () => app.quit(),
    )
    windowManager.registerDisplayListeners()
    settingsService.initializeShortcut()

    const notify = createReminderNotifier(
      reminderService,
      () => reminderScheduler,
      windowManager,
      settingsService,
    )
    reminderScheduler = new ReminderScheduler(
      reminderService,
      notify,
      () =>
        settingsService?.getApplicationSettings().missedReminderPolicy ??
        'last-24-hours',
    )
    const getSettingsSnapshot = () => ({
      settings: settingsService?.getApplicationSettings() ?? {
        theme: 'system' as const,
        quickCaptureShortcut: DEFAULT_QUICK_CAPTURE_SHORTCUT,
        closeBehavior: 'tray' as const,
        notificationSound: true,
        missedReminderPolicy: 'last-24-hours' as const,
      },
      shortcut: settingsService?.getShortcutStatus() ?? {
        accelerator: DEFAULT_QUICK_CAPTURE_SHORTCUT,
        registered: false,
        errorMessage: '全局快捷键尚未初始化。',
      },
      notificationAvailable: Notification.isSupported(),
      applicationVersion: app.getVersion(),
      databasePath: database.getHealth().path,
    })

    registerIpcHandlers({
      database,
      itemService,
      reminderService,
      reminderScheduler,
      settingsService,
      stickyWindowService,
      windowManager,
      getSettingsSnapshot,
    })
    reminderScheduler.start()
    tray = createTray(windowManager, () => app.quit())
    windowManager.createMainWindow()
    windowManager.restoreStickyWindows()
  })

  app.on('before-quit', () => {
    isQuitting = true
    windowManager?.setQuitting()
    reminderScheduler?.stop()
  })

  app.on('will-quit', () => {
    tray?.destroy()
    tray = undefined
    settingsService?.dispose()
    windowManager?.dispose()
    database.close()
  })

  app.on('window-all-closed', (event) => {
    if (!isQuitting) event.preventDefault()
  })

  app.on('activate', () => windowManager?.showMainWindow())
}
