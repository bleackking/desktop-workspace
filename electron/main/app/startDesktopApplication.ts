/**
 * Electron 应用启动编排。
 * 在业务窗口创建前完成单实例、数据库迁移和系统入口的初始化。
 */
import { app, dialog, shell } from 'electron'
import { createDefaultDesktopPetSettings } from '@shared/desktopPet'
import { createDefaultScreenshotPreferences } from '@shared/screenshot'
import { createDefaultThemePreferences } from '@shared/theme'
import { AutomaticBackupScheduler } from '../backups/automaticBackupScheduler'
import { DataSafetyService } from '../backups/dataSafetyService'
import { SqliteDatabase } from '../database/sqliteDatabase'
import { registerDataSafetyIpcHandlers } from '../ipc/registerDataSafetyIpcHandlers'
import { registerIpcHandlers } from '../ipc/registerIpcHandlers'
import { registerScreenshotIpcHandlers } from '../ipc/registerScreenshotIpcHandlers'
import { registerThemeIpcHandlers } from '../ipc/registerThemeIpcHandlers'
import { LocalLogger } from '../logging/localLogger'
import { createReminderNotifier } from '../notifications/reminderNotifier'
import { ItemRepository } from '../repositories/itemRepository'
import { ReminderRepository } from '../repositories/reminderRepository'
import { SettingRepository } from '../repositories/settingRepository'
import { StickyWindowRepository } from '../repositories/stickyWindowRepository'
import { ReminderScheduler } from '../reminders/reminderScheduler'
import { ScreenshotService } from '../screenshots/screenshotService'
import { ApplicationSettingsService } from '../services/applicationSettingsService'
import { DataDirectoryService, resolveDataDirectory } from '../services/dataDirectoryService'
import { ItemService } from '../services/itemService'
import { ReminderService } from '../services/reminderService'
import { StickyWindowService } from '../services/stickyWindowService'
import { TrashPurgeScheduler } from '../trash/trashPurgeScheduler'
import { ApplicationUpdateService } from '../updater/applicationUpdateService'
import { WindowManager } from '../windows/windowManager'
import { APPLICATION_NAME, WINDOWS_APP_USER_MODEL_ID } from './applicationIdentity'
import { configureMacOSApplicationMenus } from './applicationMenu'
import { createTray, type TrayController } from './tray'

const DEFAULT_QUICK_CAPTURE_SHORTCUT =
  process.platform === 'darwin' ? 'Command+Option+Space' : 'Control+Alt+Space'
const DEFAULT_SCREENSHOT_SHORTCUT =
  process.platform === 'darwin' ? 'Command+Shift+X' : 'Control+Shift+X'

/** 保持托盘实例的强引用，避免被垃圾回收后从系统通知区域消失。 */
let tray: TrayController | undefined

export function startDesktopApplication() {
  const lockAcquired = app.requestSingleInstanceLock()
  if (!lockAcquired) {
    app.quit()
    return
  }
  app.setName(APPLICATION_NAME)

  if (process.platform === 'win32') app.setAppUserModelId(WINDOWS_APP_USER_MODEL_ID)

  const defaultUserDataPath = app.getPath('userData')
  const appDataPath = app.getPath('appData')
  const userDataPath = resolveDataDirectory(appDataPath, defaultUserDataPath)
  app.setPath('userData', userDataPath)
  const logger = new LocalLogger(userDataPath)
  logger.initialize()
  const database = new SqliteDatabase(logger)
  let automaticBackupScheduler: AutomaticBackupScheduler | undefined
  let reminderScheduler: ReminderScheduler | undefined
  let trashPurgeScheduler: TrashPurgeScheduler | undefined
  let settingsService: ApplicationSettingsService | undefined
  let screenshotService: ScreenshotService | undefined
  let updateService: ApplicationUpdateService | undefined
  let windowManager: WindowManager | undefined
  let isQuitting = false

  const requestScreenshot = () => {
    void screenshotService?.start().then(async (result) => {
      if (result.status === 'success' || result.status === 'busy') return
      if (process.platform === 'darwin' && result.status === 'permission-denied') {
        const response = await dialog.showMessageBox({
          type: 'warning',
          title: '需要屏幕录制权限',
          message: result.message,
          detail: '桌面工作台只在你主动截图时读取屏幕图像，不会录制系统音频。',
          buttons: ['打开系统设置', '取消'],
          defaultId: 0,
          cancelId: 1,
        })
        if (response.response === 0) {
          await shell.openExternal(
            'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
          )
        }
        return
      }
      await dialog.showMessageBox({
        type: result.status === 'busy' ? 'info' : 'warning',
        title: '无法开始截图',
        message: result.message,
      })
    })
  }

  const handleUncaughtException = (error: Error) => {
    logger.error('application.uncaught-exception', error)
  }
  const handleUnhandledRejection = (reason: unknown) => {
    logger.error('application.unhandled-rejection', reason)
  }
  const prepareForShutdown = () => {
    if (isQuitting) return
    isQuitting = true
    windowManager?.setQuitting()
    reminderScheduler?.stop()
    automaticBackupScheduler?.stop()
    trashPurgeScheduler?.stop()
    logger.info('application.stopping')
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
      DEFAULT_SCREENSHOT_SHORTCUT,
      () => windowManager?.toggleQuickCapture(),
      requestScreenshot,
      logger,
      process.platform !== 'darwin',
    )
    windowManager = new WindowManager(
      settingsService,
      stickyWindowService,
      () => app.quit(),
      (input) => {
        const nextSettings = settingsService?.updateApplicationSettings({
          desktopPet: input,
        })
        if (!nextSettings) return undefined
        windowManager?.broadcastSettingsChanged(getSettingsSnapshot())
        return nextSettings.desktopPet
      },
      () => tray?.refresh(),
    )
    screenshotService = new ScreenshotService(settingsService)
    windowManager.registerDisplayListeners()
    updateService = new ApplicationUpdateService(
      logger,
      (status) => {
        windowManager?.broadcastApplicationUpdateStatus(status)
      },
      prepareForShutdown,
    )
    configureMacOSApplicationMenus(
      windowManager,
      requestScreenshot,
      () => screenshotService?.restoreAllPins(),
    )
    settingsService.initializeShortcuts()
    settingsService.initializeLaunchAtLogin()

    const notify = createReminderNotifier(windowManager, settingsService)
    reminderScheduler = new ReminderScheduler(
      reminderService,
      notify,
      () => settingsService?.getApplicationSettings().missedReminderPolicy ?? 'last-24-hours',
      logger,
    )
    function getSettingsSnapshot() {
      return {
        settings: settingsService?.getApplicationSettings() ?? {
          themePreferences: createDefaultThemePreferences(),
          translucentSidebar: false,
          quickCaptureShortcut: DEFAULT_QUICK_CAPTURE_SHORTCUT,
          launchAtLogin: true,
          closeBehavior: 'tray' as const,
          confirmBeforeClose: process.platform !== 'darwin',
          happyWorkEffectsEnabled: false,
          notificationSound: true,
          notificationSoundVoice: 'female-1' as const,
          missedReminderPolicy: 'last-24-hours' as const,
          automaticBackupEnabled: false,
          automaticBackupFrequency: null,
          automaticBackupRetention: null,
          screenshotPreferences: createDefaultScreenshotPreferences(
            DEFAULT_SCREENSHOT_SHORTCUT,
          ),
          desktopPet: createDefaultDesktopPetSettings(),
        },
        shortcut: settingsService?.getShortcutStatus() ?? {
          accelerator: DEFAULT_QUICK_CAPTURE_SHORTCUT,
          registered: false,
          errorMessage: '全局快捷键尚未初始化。',
        },
        screenshotShortcut: settingsService?.getScreenshotShortcutStatus() ?? {
          accelerator: DEFAULT_SCREENSHOT_SHORTCUT,
          registered: false,
          errorMessage: '全局快捷键尚未初始化。',
        },
        notificationAvailable: true,
        applicationVersion: app.getVersion(),
        databasePath: database.getHealth().path,
      }
    }

    const databaseHealth = database.getHealth()
    const dataSafetyService = new DataSafetyService(
      connection,
      databaseHealth.path,
      userDataPath,
      app.getVersion(),
      databaseHealth.schemaVersion,
      logger,
    )
    const dataDirectoryService = new DataDirectoryService(
      userDataPath,
      databaseHealth.path,
      connection,
      appDataPath,
      logger,
    )
    automaticBackupScheduler = new AutomaticBackupScheduler(
      dataSafetyService,
      settingsService,
      logger,
    )
    trashPurgeScheduler = new TrashPurgeScheduler(itemService, windowManager, logger)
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
    registerScreenshotIpcHandlers(screenshotService)
    registerThemeIpcHandlers({ settingsService, windowManager, getSettingsSnapshot })
    registerDataSafetyIpcHandlers({
      dataSafetyService,
      dataDirectoryService,
      logger,
      applicationVersion: app.getVersion(),
      schemaVersion: databaseHealth.schemaVersion,
      onRestored: () => {
        if (!reminderScheduler || !windowManager) return
        reminderScheduler.stop()
        settingsService?.initializeShortcuts()
        windowManager.synchronizeAfterDataRestore(getSettingsSnapshot())
        reminderScheduler.start()
        automaticBackupScheduler?.refresh()
        trashPurgeScheduler?.refresh()
      },
      onDataDirectoryChanged: () => {
        if (process.env.VITE_DEV_SERVER_URL) {
          // 开发模式由 Vite 管理 Electron 子进程，直接重启会脱离开发服务器并加载旧构建产物。
          void dialog.showMessageBox({
            type: 'info',
            title: '数据目录已迁移',
            message: '开发模式下请手动关闭应用，并重新执行 pnpm dev 以应用新目录。',
          })
          return
        }
        app.relaunch()
        app.quit()
      },
    })
    reminderScheduler.start()
    tray = createTray(
      windowManager,
      requestScreenshot,
      () => screenshotService?.restoreAllPins(),
      () => app.quit(),
    )
    automaticBackupScheduler.start()
    trashPurgeScheduler.start()
    windowManager.createMainWindow()
    windowManager.restoreStickyWindows()
    windowManager.synchronizeDesktopPet(settingsService.getApplicationSettings().desktopPet)
    updateService.start()
  })

  app.on('before-quit', () => {
    prepareForShutdown()
  })

  app.on('will-quit', () => {
    tray?.instance.destroy()
    tray = undefined
    settingsService?.dispose()
    screenshotService?.dispose()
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
