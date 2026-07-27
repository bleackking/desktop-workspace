/**
 * Electron 应用启动编排。
 * 在业务窗口创建前完成单实例、数据库迁移和系统入口的初始化。
 */
import { app, dialog, Notification, type Tray } from 'electron'
import { AutomaticBackupScheduler } from '../backups/automaticBackupScheduler'
import { DataSafetyService } from '../backups/dataSafetyService'
import { SqliteDatabase } from '../database/sqliteDatabase'
import { registerDataSafetyIpcHandlers } from '../ipc/registerDataSafetyIpcHandlers'
import { registerIpcHandlers } from '../ipc/registerIpcHandlers'
import { LocalLogger } from '../logging/localLogger'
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
import { ApplicationUpdateService } from '../updater/applicationUpdateService'
import { WindowManager } from '../windows/windowManager'
import { configureMacOSApplicationMenus } from './applicationMenu'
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

  const userDataPath = app.getPath('userData')
  const logger = new LocalLogger(userDataPath)
  logger.initialize()
  const database = new SqliteDatabase(logger)
  let automaticBackupScheduler: AutomaticBackupScheduler | undefined
  let reminderScheduler: ReminderScheduler | undefined
  let settingsService: ApplicationSettingsService | undefined
  let updateService: ApplicationUpdateService | undefined
  let windowManager: WindowManager | undefined
  let isQuitting = false

  const handleUncaughtException = (error: Error) => {
    logger.error('application.uncaught-exception', error)
  }
  const handleUnhandledRejection = (reason: unknown) => {
    logger.error('application.unhandled-rejection', reason)
  }
  process.on('uncaughtExceptionMonitor', handleUncaughtException)
  process.on('unhandledRejection', handleUnhandledRejection)

  app.on('second-instance', () => windowManager?.showMainWindow())

  app.whenReady().then(async () => {
    try {
      await database.initialize(userDataPath)
      logger.info('database.initialized', {
        schemaVersion: database.getHealth().schemaVersion,
      })
    } catch (error) {
      // 迁移失败时不打开业务窗口，避免未知结构继续被写入。
      logger.error('database.initialization.failed', error)
      dialog.showErrorBox(
        '本地数据库启动失败',
        '无法完成本地数据迁移，应用未进入读写模式。请保留数据目录并导出日志后联系维护者。',
      )
      app.quit()
      return
    }

    const connection = database.getConnection()
    const itemService = new ItemService(new ItemRepository(connection))
    const reminderService = new ReminderService(new ReminderRepository(connection))
    const stickyWindowService = new StickyWindowService(new StickyWindowRepository(connection))
    settingsService = new ApplicationSettingsService(
      new SettingRepository(connection),
      DEFAULT_QUICK_CAPTURE_SHORTCUT,
      () => windowManager?.toggleQuickCapture(),
      logger,
      process.platform !== 'darwin',
    )
    windowManager = new WindowManager(settingsService, stickyWindowService, () => app.quit())
    windowManager.registerDisplayListeners()
    updateService = new ApplicationUpdateService(logger, (status) => {
      windowManager?.broadcastApplicationUpdateStatus(status)
    })
    configureMacOSApplicationMenus(windowManager)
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
      () => settingsService?.getApplicationSettings().missedReminderPolicy ?? 'last-24-hours',
      logger,
    )
    const getSettingsSnapshot = () => ({
      settings: settingsService?.getApplicationSettings() ?? {
        theme: 'system' as const,
        quickCaptureShortcut: DEFAULT_QUICK_CAPTURE_SHORTCUT,
        closeBehavior: 'tray' as const,
        confirmBeforeClose: process.platform !== 'darwin',
        notificationSound: true,
        missedReminderPolicy: 'last-24-hours' as const,
        automaticBackupEnabled: false,
        automaticBackupFrequency: null,
        automaticBackupRetention: null,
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

    const databaseHealth = database.getHealth()
    const dataSafetyService = new DataSafetyService(
      connection,
      databaseHealth.path,
      userDataPath,
      app.getVersion(),
      databaseHealth.schemaVersion,
      logger,
    )
    automaticBackupScheduler = new AutomaticBackupScheduler(
      dataSafetyService,
      settingsService,
      logger,
    )
    registerIpcHandlers({
      database,
      automaticBackupScheduler,
      itemService,
      reminderService,
      reminderScheduler,
      settingsService,
      stickyWindowService,
      updateService,
      windowManager,
      getSettingsSnapshot,
    })
    registerDataSafetyIpcHandlers({
      dataSafetyService,
      logger,
      applicationVersion: app.getVersion(),
      schemaVersion: databaseHealth.schemaVersion,
      onRestored: () => {
        if (!reminderScheduler || !windowManager) return
        reminderScheduler.stop()
        settingsService?.initializeShortcut()
        windowManager.synchronizeAfterDataRestore(getSettingsSnapshot())
        reminderScheduler.start()
        automaticBackupScheduler?.refresh()
      },
    })
    reminderScheduler.start()
    tray = createTray(windowManager, () => app.quit())
    automaticBackupScheduler.start()
    windowManager.createMainWindow()
    windowManager.restoreStickyWindows()
    updateService.start()
  })

  app.on('before-quit', () => {
    isQuitting = true
    windowManager?.setQuitting()
    reminderScheduler?.stop()
    automaticBackupScheduler?.stop()
    logger.info('application.stopping')
  })

  app.on('will-quit', () => {
    tray?.destroy()
    tray = undefined
    settingsService?.dispose()
    updateService?.dispose()
    windowManager?.dispose()
    database.close()
    process.removeListener('uncaughtExceptionMonitor', handleUncaughtException)
    process.removeListener('unhandledRejection', handleUnhandledRejection)
  })

  app.on('window-all-closed', (event) => {
    if (!isQuitting) event.preventDefault()
  })

  app.on('activate', () => windowManager?.showMainWindow())
}
