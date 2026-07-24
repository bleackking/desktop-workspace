/**
 * Electron 应用启动编排。
 * 在业务窗口创建前完成单实例、数据库迁移和系统入口的初始化。
 */
import { app, dialog, globalShortcut, type Tray } from 'electron'
import { SqliteDatabase } from '../database/sqliteDatabase'
import { registerIpcHandlers } from '../ipc/registerIpcHandlers'
import { createReminderNotifier } from '../notifications/reminderNotifier'
import { ItemRepository } from '../repositories/itemRepository'
import { ReminderRepository } from '../repositories/reminderRepository'
import { ReminderScheduler } from '../reminders/reminderScheduler'
import { ItemService } from '../services/itemService'
import { ReminderService } from '../services/reminderService'
import { createTray } from './tray'
import { WindowManager } from '../windows/windowManager'

const QUICK_CAPTURE_SHORTCUT = process.platform === 'darwin' ? 'Command+Option+Space' : 'Control+Alt+Space'
const WINDOWS_APP_USER_MODEL_ID = 'com.desktop.workspace'

/** 保持托盘实例的强引用，避免被垃圾回收后从系统通知区域消失。 */
let tray: Tray | undefined

export function startDesktopApplication() {
  const lockAcquired = app.requestSingleInstanceLock()
  if (!lockAcquired) {
    app.quit()
    return
  }

  const database = new SqliteDatabase()
  const windowManager = new WindowManager()
  let reminderScheduler: ReminderScheduler | undefined
  let isShortcutRegistered = false
  let isQuitting = false

  app.on('second-instance', () => windowManager.showMainWindow())

  app.whenReady().then(() => {
    try {
      database.initialize(app.getPath('userData'))
    } catch (error) {
      // 迁移失败时不打开业务窗口，避免未知结构继续被写入。
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('[Desktop Workspace] 本地数据库初始化失败：', error)
      dialog.showErrorBox('本地数据库启动失败', `无法完成本地数据迁移，应用未进入读写模式。\n\n错误详情：${errorMessage}`)
      return
    }

    const connection = database.getConnection()
    const itemService = new ItemService(new ItemRepository(connection))
    const reminderService = new ReminderService(new ReminderRepository(connection))
    const notify = createReminderNotifier(reminderService, () => reminderScheduler, windowManager)
    reminderScheduler = new ReminderScheduler(reminderService, notify)

    isShortcutRegistered = globalShortcut.register(QUICK_CAPTURE_SHORTCUT, () => windowManager.openQuickCapture())
    registerIpcHandlers({
      database,
      itemService,
      reminderService,
      reminderScheduler,
      windowManager,
      isShortcutRegistered: () => isShortcutRegistered,
    })
    reminderScheduler.start()
    tray = createTray(windowManager, () => app.quit())
    windowManager.createMainWindow()
  })

  app.on('before-quit', () => {
    isQuitting = true
    windowManager.setQuitting()
    reminderScheduler?.stop()
    tray?.destroy()
    tray = undefined
    globalShortcut.unregisterAll()
    database.close()
  })

  app.on('window-all-closed', (event) => {
    if (!isQuitting) event.preventDefault()
  })

  app.on('activate', () => windowManager.showMainWindow())
}

