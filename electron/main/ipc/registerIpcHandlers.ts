/**
 * IPC 处理器注册。
 * 请求在边界处做运行时校验，避免渲染进程构造未定义的窗口操作与数据结构。
 */
import { ipcMain, shell } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS, type ApplicationHealth } from '@shared/ipc'
import {
  DESKTOP_PET_MAX_OPACITY,
  DESKTOP_PET_MAX_SIZE,
  DESKTOP_PET_MIN_OPACITY,
  DESKTOP_PET_MIN_SIZE,
  desktopPetActionValues,
} from '@shared/desktopPet'
import { categoryIconNames } from '@shared/items'
import {
  reminderSoundVoices,
  type ApplicationSettingsSnapshot,
} from '@shared/settings'
import { themePreferencesSchema } from '@shared/themeValidation'
import type { AutomaticBackupScheduler } from '../backups/automaticBackupScheduler'
import type { SqliteDatabase } from '../database/sqliteDatabase'
import type { ReminderScheduler } from '../reminders/reminderScheduler'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { ItemService } from '../services/itemService'
import type { ReminderService } from '../services/reminderService'
import type { StickyWindowService } from '../services/stickyWindowService'
import type { ApplicationUpdateService } from '../updater/applicationUpdateService'
import type { WindowManager } from '../windows/windowManager'

const idSchema = z.string().uuid()
const windowControlSchema = z.enum(['minimize', 'toggle-maximize', 'close'])
const mainWindowCloseDecisionSchema = z
  .object({
    action: z.enum(['tray', 'quit', 'cancel']),
    doNotAskAgain: z.boolean(),
  })
  .strict()
const itemTypeSchema = z.enum(['note', 'todo'])
const itemStatusSchema = z.enum(['active', 'archived'])
const itemQueryStatusSchema = z.enum(['active', 'archived', 'deleted'])
const todoStatusSchema = z.enum(['pending', 'completed']).nullable()
const prioritySchema = z.enum(['none', 'low', 'medium', 'high'])
const itemQuerySchema = z
  .object({
    status: itemQueryStatusSchema.optional(),
    type: itemTypeSchema.optional(),
    todoStatus: z.enum(['pending', 'completed']).optional(),
    categoryId: idSchema.nullable().optional(),
    tagId: idSchema.optional(),
    favoriteOnly: z.boolean().optional(),
    search: z.string().max(300).optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .strict()
const createItemSchema = z
  .object({
    type: itemTypeSchema.optional(),
    title: z.string().max(300).optional(),
    content: z.string().max(200000).optional(),
    categoryId: idSchema.nullable().optional(),
    tagIds: z.array(idSchema).max(50).optional(),
    dueAt: z.string().datetime().nullable().optional(),
    scheduledStartAt: z.string().datetime().nullable().optional(),
    scheduledEndAt: z.string().datetime().nullable().optional(),
  })
  .strict()
const updateItemSchema = createItemSchema
  .partial()
  .extend({
    priority: prioritySchema.optional(),
    isFavorite: z.boolean().optional(),
    todoStatus: todoStatusSchema.optional(),
    status: itemStatusSchema.optional(),
    expectedRevision: z.number().int().positive().optional(),
  })
  .strict()
const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(50),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    icon: z.enum(categoryIconNames),
  })
  .strict()
const reorderCategoriesSchema = z
  .object({ categoryIds: z.array(idSchema).min(1).max(500) })
  .strict()
const createTagSchema = z
  .object({
    name: z.string().trim().min(1).max(50),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable()
      .optional(),
  })
  .strict()
const reminderAgendaSchema = z
  .object({ startAt: z.string().datetime(), endAt: z.string().datetime() })
  .strict()
const parseReminderSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
    timezone: z.string().trim().min(1).max(100),
  })
  .strict()
const createReminderSchema = z
  .object({
    itemId: idSchema,
    scheduledAt: z.string().datetime(),
    timezone: z.string().trim().min(1).max(100),
    sourceText: z.string().max(500).optional(),
    title: z.string().max(300).optional(),
    recurrence: z
      .object({
        frequency: z.enum(['daily', 'weekly', 'monthly']),
        interval: z.number().int().min(1).max(365),
        byWeekday: z.array(z.number().int().min(0).max(6)).max(7).optional(),
        byMonthDay: z.array(z.number().int().min(1).max(31)).max(31).optional(),
        isLastDayOfMonth: z.boolean().optional(),
        hour: z.number().int().min(0).max(23),
        minute: z.number().int().min(0).max(59),
        startAt: z.string().datetime(),
      })
      .strict()
      .optional(),
  })
  .strict()
const recurringReminderActionSchema = z.enum(['pause', 'resume', 'cancel'])
const externalUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    const protocol = new URL(value).protocol
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:'
  })
const snoozeReminderSchema = z
  .number()
  .int()
  .min(1)
  .max(24 * 60)
const screenshotPreferencesSchema = z
  .object({
    shortcutEnabled: z.boolean(),
    shortcut: z.string().trim().min(3).max(100),
    autoCopy: z.boolean(),
    playSound: z.boolean(),
    showSelectionSize: z.boolean(),
    magnifierEnabled: z.boolean(),
    saveFormat: z.enum(['png', 'jpeg']),
    jpegQuality: z.number().int().min(50).max(100),
    annotationColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    annotationStrokeWidth: z.number().min(1).max(16),
    annotationFontSize: z.number().min(12).max(72),
    rememberLastTool: z.boolean(),
    lastAnnotationTool: z.enum([
      'select',
      'rectangle',
      'circle',
      'arrow',
      'line',
      'pen',
      'text',
      'mosaic',
      'serial',
    ]),
    hidePinToolbar: z.boolean(),
    pinOpacity: z.number().min(0.4).max(1),
  })
  .strict()
const desktopPetSettingsSchema = z
  .object({
    enabled: z.boolean().optional(),
    size: z
      .number()
      .int()
      .min(DESKTOP_PET_MIN_SIZE)
      .max(DESKTOP_PET_MAX_SIZE)
      .optional(),
    opacity: z
      .number()
      .min(DESKTOP_PET_MIN_OPACITY)
      .max(DESKTOP_PET_MAX_OPACITY)
      .optional(),
    clickThrough: z.boolean().optional(),
  })
  .strict()
const desktopPetActionSchema = z.enum(desktopPetActionValues)
const desktopPetMovePhaseSchema = z.enum(['start', 'update', 'end'])
const applicationSettingsSchema = z
  .object({
    themePreferences: themePreferencesSchema.optional(),
    translucentSidebar: z.boolean().optional(),
    quickCaptureShortcut: z.string().trim().min(3).max(100).optional(),
    launchAtLogin: z.boolean().optional(),
    closeBehavior: z.enum(['tray', 'quit']).optional(),
    confirmBeforeClose: z.boolean().optional(),
    happyWorkEffectsEnabled: z.boolean().optional(),
    notificationSound: z.boolean().optional(),
    notificationSoundVoice: z.enum(reminderSoundVoices).optional(),
    missedReminderPolicy: z.enum(['last-24-hours', 'all', 'ignore']).optional(),
    automaticBackupEnabled: z.boolean().optional(),
    automaticBackupFrequency: z.enum(['daily', 'weekly', 'monthly']).nullable().optional(),
    automaticBackupRetention: z.number().int().min(1).max(100).nullable().optional(),
    screenshotPreferences: screenshotPreferencesSchema.optional(),
    desktopPet: desktopPetSettingsSchema.optional(),
  })
  .strict()
const quickCaptureDraftSchema = z
  .object({
    content: z.string().max(200000),
    type: itemTypeSchema,
    categoryId: idSchema.nullable(),
    tagIds: z.array(idSchema).max(50),
  })
  .strict()
const stickyStateUpdateSchema = z
  .object({
    alwaysOnTop: z.boolean().optional(),
    opacity: z.number().min(0.45).max(1).optional(),
    theme: z.enum(['yellow', 'blue', 'green', 'pink', 'white']).optional(),
    isMinimal: z.boolean().optional(),
  })
  .strict()

export function registerIpcHandlers(options: {
  automaticBackupScheduler: AutomaticBackupScheduler
  database: SqliteDatabase
  itemService: ItemService
  reminderService: ReminderService
  reminderScheduler: ReminderScheduler
  settingsService: ApplicationSettingsService
  stickyWindowService: StickyWindowService
  updateService: ApplicationUpdateService
  windowManager: WindowManager
  getSettingsSnapshot: () => ApplicationSettingsSnapshot
}) {
  ipcMain.handle(IPC_CHANNELS.applicationHealth, (): ApplicationHealth => {
    const databaseHealth = options.database.getHealth()
    return {
      database: 'ready',
      databasePath: databaseHealth.path,
      schemaVersion: databaseHealth.schemaVersion,
      shortcutRegistered: options.settingsService.getShortcutStatus().registered,
      screenshotShortcutRegistered:
        options.settingsService.getScreenshotShortcutStatus().registered,
    }
  })
  ipcMain.handle(IPC_CHANNELS.applicationSettingsGet, () => options.getSettingsSnapshot())
  ipcMain.handle(IPC_CHANNELS.applicationAppearanceCapabilitiesGet, () =>
    options.windowManager.getAppearanceCapabilities(),
  )
  ipcMain.handle(IPC_CHANNELS.applicationUpdateStatusGet, () => options.updateService.getStatus())
  ipcMain.handle(IPC_CHANNELS.applicationUpdateCheck, () => options.updateService.checkForUpdates())
  ipcMain.handle(IPC_CHANNELS.applicationUpdateDownload, () =>
    options.updateService.downloadUpdate(),
  )
  ipcMain.handle(IPC_CHANNELS.applicationUpdateInstall, () => options.updateService.installUpdate())
  ipcMain.handle(IPC_CHANNELS.externalOpen, (_event, url: unknown) =>
    shell.openExternal(externalUrlSchema.parse(url)),
  )
  ipcMain.handle(IPC_CHANNELS.applicationSettingsUpdate, (_event, input: unknown) => {
    options.settingsService.updateApplicationSettings(applicationSettingsSchema.parse(input))
    options.automaticBackupScheduler.refresh()
    const snapshot = options.getSettingsSnapshot()
    options.windowManager.applyApplicationAppearance(snapshot.settings)
    options.windowManager.synchronizeDesktopPet(snapshot.settings.desktopPet)
    options.windowManager.broadcastSettingsChanged(snapshot)
    return snapshot
  })
  ipcMain.handle(IPC_CHANNELS.windowControl, (event, action: unknown) =>
    options.windowManager.controlWindow(event.sender.id, windowControlSchema.parse(action)),
  )
  ipcMain.handle(IPC_CHANNELS.windowMaximizedStateGet, (event) =>
    options.windowManager.isWindowMaximized(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.windowAppearanceReady, (event) =>
    options.windowManager.markWindowAppearanceReady(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.quickCapture, () => options.windowManager.openQuickCapture())
  ipcMain.handle(IPC_CHANNELS.categoryManagerOpen, () =>
    options.windowManager.openCategoryManager(),
  )
  ipcMain.handle(IPC_CHANNELS.windowCloseDecision, (_event, input: unknown) => {
    const decision = mainWindowCloseDecisionSchema.parse(input)
    if (decision.action !== 'cancel' && decision.doNotAskAgain) {
      options.settingsService.updateApplicationSettings({
        closeBehavior: decision.action,
        confirmBeforeClose: false,
      })
      options.windowManager.broadcastSettingsChanged(options.getSettingsSnapshot())
    }
    options.windowManager.resolveMainWindowClose(decision.action)
  })
  ipcMain.handle(IPC_CHANNELS.quickCaptureHide, () => options.windowManager.hideQuickCapture())
  ipcMain.handle(IPC_CHANNELS.desktopPetMove, (event, phase: unknown) =>
    options.windowManager.moveDesktopPet(event.sender.id, desktopPetMovePhaseSchema.parse(phase)),
  )
  ipcMain.handle(IPC_CHANNELS.desktopPetOpenToday, (event) =>
    options.windowManager.openDesktopPetToday(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.desktopPetOpenSettings, (event) =>
    options.windowManager.openDesktopPetSettings(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.desktopPetPreview, (event, action: unknown) =>
    options.windowManager.previewDesktopPetAction(
      event.sender.id,
      desktopPetActionSchema.parse(action),
    ),
  )
  ipcMain.handle(IPC_CHANNELS.quickCaptureDraftGet, () =>
    options.settingsService.getQuickCaptureDraft(),
  )
  ipcMain.handle(IPC_CHANNELS.quickCaptureDraftSave, (_event, draft: unknown) => {
    options.settingsService.saveQuickCaptureDraft(quickCaptureDraftSchema.parse(draft))
  })
  ipcMain.handle(IPC_CHANNELS.stickyOpen, (_event, itemId: unknown) => {
    const id = idSchema.parse(itemId)
    const item = options.itemService.get(id)
    if (!item || item.status === 'deleted') throw new Error('无法为已删除或不存在的条目打开便签。')
    options.windowManager.openSticky(id)
  })
  ipcMain.handle(IPC_CHANNELS.stickyClose, (_event, itemId: unknown) =>
    options.windowManager.closeSticky(idSchema.parse(itemId)),
  )
  ipcMain.handle(IPC_CHANNELS.stickyStateGet, (_event, itemId: unknown) =>
    options.stickyWindowService.get(idSchema.parse(itemId)),
  )
  ipcMain.handle(IPC_CHANNELS.stickyStateUpdate, (_event, itemId: unknown, input: unknown) =>
    options.windowManager.updateStickyState(
      idSchema.parse(itemId),
      stickyStateUpdateSchema.parse(input),
    ),
  )
  /** 分类数量只统计活跃条目，条目归属或状态变化后需同步所有窗口。 */
  const broadcastCategoryCounts = () => {
    options.windowManager.broadcastCategoriesChanged(options.itemService.listCategories())
  }

  ipcMain.handle(IPC_CHANNELS.itemList, (_event, query: unknown) =>
    options.itemService.list(itemQuerySchema.parse(query)),
  )
  ipcMain.handle(IPC_CHANNELS.itemGet, (_event, id: unknown) =>
    options.itemService.get(idSchema.parse(id)),
  )
  ipcMain.handle(IPC_CHANNELS.itemCreate, (event, input: unknown) => {
    const createInput = createItemSchema.parse(input)
    const item = options.itemService.create(createInput)
    options.windowManager.broadcastItemChanged(item, event.sender.id)
    if (item.categoryId) broadcastCategoryCounts()
    return item
  })
  ipcMain.handle(IPC_CHANNELS.itemUpdate, (event, id: unknown, input: unknown) => {
    const updateInput = updateItemSchema.parse(input)
    const itemId = idSchema.parse(id)
    const previousStatus = options.itemService.get(itemId)?.status
    const item = options.itemService.update(itemId, updateInput)
    options.windowManager.broadcastItemChanged(item, event.sender.id)
    if (updateInput.categoryId !== undefined || updateInput.status !== undefined) {
      broadcastCategoryCounts()
    }
    /** 归档或恢复会改变提醒的可触发集合，需要立即重排调度器。 */
    if (updateInput.status !== undefined && updateInput.status !== previousStatus) {
      /** 取消归档时先作废归档期间已过期的提醒，避免旧提醒立即补发。 */
      if (updateInput.status === 'active') options.reminderService.resumeItemReminders(itemId)
      /** 归档后条目的提醒不应继续存在：关闭它的桌面提醒浮窗。 */
      if (updateInput.status === 'archived') {
        options.windowManager.closeReminderAlertsByItemId(itemId)
      }

      options.reminderScheduler.rescan()
      options.windowManager.broadcastRemindersChanged()

    }
    return item
  })
  ipcMain.handle(IPC_CHANNELS.itemRemove, (event, id: unknown) => {
    const itemId = idSchema.parse(id)
    const item = options.itemService.get(itemId)
    options.itemService.remove(itemId)
    options.windowManager.closeSticky(itemId)
    options.windowManager.closeReminderAlertsByItemId(itemId)

    options.windowManager.broadcastItemRemoved(itemId, event.sender.id)
    if (item?.categoryId) broadcastCategoryCounts()
    options.reminderScheduler.rescan()
    options.windowManager.broadcastRemindersChanged()

  })
  ipcMain.handle(IPC_CHANNELS.itemRestore, (event, id: unknown) => {
    const restoredItemId = idSchema.parse(id)
    const item = options.itemService.restore(restoredItemId)
    /** 恢复时先作废归档/删除期间已过期的提醒，避免旧提醒立即补发。 */
    options.reminderService.resumeItemReminders(restoredItemId)
    options.windowManager.broadcastItemChanged(item, event.sender.id)
    if (item.categoryId) broadcastCategoryCounts()
    options.reminderScheduler.rescan()
    options.windowManager.broadcastRemindersChanged()

    return item
  })
  ipcMain.handle(IPC_CHANNELS.itemPurge, (event, id: unknown) => {
    const itemId = idSchema.parse(id)
    const item = options.itemService.get(itemId)
    options.itemService.purge(itemId)
    options.windowManager.closeSticky(itemId)
    options.windowManager.closeReminderAlertsByItemId(itemId)
    options.windowManager.broadcastItemRemoved(itemId, event.sender.id)
    if (item?.categoryId) broadcastCategoryCounts()
  })
  ipcMain.handle(IPC_CHANNELS.categoryList, () => options.itemService.listCategories())
  ipcMain.handle(IPC_CHANNELS.categoryCreate, (_event, input: unknown) => {
    const category = options.itemService.createCategory(createCategorySchema.parse(input))
    options.windowManager.broadcastCategoriesChanged(options.itemService.listCategories())
    return category
  })
  ipcMain.handle(IPC_CHANNELS.categoryUpdate, (_event, id: unknown, input: unknown) => {
    const category = options.itemService.updateCategory(
      idSchema.parse(id),
      createCategorySchema.parse(input),
    )
    options.windowManager.broadcastCategoriesChanged(options.itemService.listCategories())
    return category
  })
  ipcMain.handle(IPC_CHANNELS.categoryReorder, (_event, input: unknown) => {
    const categories = options.itemService.reorderCategories(reorderCategoriesSchema.parse(input))
    options.windowManager.broadcastCategoriesChanged(categories)
    return categories
  })
  ipcMain.handle(IPC_CHANNELS.categoryRemove, (event, id: unknown) => {
    const result = options.itemService.removeCategory(idSchema.parse(id))
    result.affectedItems.forEach((item) =>
      options.windowManager.broadcastItemChanged(item, event.sender.id),
    )
    options.windowManager.broadcastCategoriesChanged(options.itemService.listCategories())
    return result
  })
  ipcMain.handle(IPC_CHANNELS.tagList, () => options.itemService.listTags())
  ipcMain.handle(IPC_CHANNELS.tagCreate, (_event, input: unknown) =>
    options.itemService.createTag(createTagSchema.parse(input)),
  )
  ipcMain.handle(IPC_CHANNELS.reminderAgenda, (_event, query: unknown) =>
    options.reminderService.listAgenda(reminderAgendaSchema.parse(query)),
  )
  ipcMain.handle(IPC_CHANNELS.reminderParse, (_event, input: unknown) =>
    options.reminderService.parse(parseReminderSchema.parse(input)),
  )
  ipcMain.handle(IPC_CHANNELS.reminderCreate, (_event, input: unknown) => {
    const result = options.reminderService.create(createReminderSchema.parse(input))
    result.replacedInstanceIds.forEach((instanceId) =>
      options.windowManager.closeReminderAlertByInstanceId(instanceId),
    )
    options.reminderScheduler.rescan()
    options.windowManager.broadcastRemindersChanged()
    return result.reminder
  })
  ipcMain.handle(IPC_CHANNELS.reminderComplete, (event, instanceId: unknown) => {
    const completedInstanceId = idSchema.parse(instanceId)
    options.reminderService.complete(completedInstanceId)
    options.reminderScheduler.rescan()
    // 无论从提醒浮窗还是主窗口处理，都关闭对应浮窗并通知所有窗口刷新提醒状态。
    options.windowManager.closeReminderAlertByInstanceId(completedInstanceId, event.sender.id)
    options.windowManager.broadcastRemindersChanged()
  })
  ipcMain.handle(IPC_CHANNELS.reminderDismiss, (event, instanceId: unknown) => {
    const dismissedInstanceId = idSchema.parse(instanceId)
    options.reminderService.dismiss(dismissedInstanceId)
    options.reminderScheduler.rescan()
    options.windowManager.closeReminderAlertByInstanceId(dismissedInstanceId, event.sender.id)
    options.windowManager.broadcastRemindersChanged()
  })
  ipcMain.handle(IPC_CHANNELS.reminderAlertGet, (event) =>
    options.windowManager.getReminderAlertByWebContents(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.reminderAlertClose, (event) =>
    options.windowManager.closeReminderAlertByWebContents(event.sender.id),
  )
  ipcMain.handle(IPC_CHANNELS.reminderRulesList, (_event, itemId: unknown) =>
    options.reminderService.listRules(idSchema.parse(itemId)),
  )
  ipcMain.handle(
    IPC_CHANNELS.reminderRecurringAction,
    (_event, ruleId: unknown, action: unknown) => {
      const rule = options.reminderService.updateRecurring(
        idSchema.parse(ruleId),
        recurringReminderActionSchema.parse(action),
      )
      options.reminderScheduler.rescan()
      options.windowManager.broadcastRemindersChanged()
      return rule
    },
  )
  ipcMain.handle(IPC_CHANNELS.reminderSnooze, (event, instanceId: unknown, minutes: unknown) => {
    const snoozedInstanceId = idSchema.parse(instanceId)
    const reminder = options.reminderService.snooze(
      snoozedInstanceId,
      snoozeReminderSchema.parse(minutes),
    )
    options.reminderScheduler.rescan()
    options.windowManager.closeReminderAlertByInstanceId(snoozedInstanceId, event.sender.id)
    options.windowManager.broadcastRemindersChanged()
    return reminder
  })
}
