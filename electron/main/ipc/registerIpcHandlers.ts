/**
 * IPC 处理器注册。
 * 请求在边界处做运行时校验，避免渲染进程构造未定义的窗口操作与数据结构。
 */
import { ipcMain } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS, type ApplicationHealth } from '../../../shared/ipc'
import type { SqliteDatabase } from '../database/sqliteDatabase'
import type { ReminderScheduler } from '../reminders/reminderScheduler'
import type { ItemService } from '../services/itemService'
import type { ReminderService } from '../services/reminderService'
import type { WindowManager } from '../windows/windowManager'

const idSchema = z.string().uuid()
const windowControlSchema = z.enum(['minimize', 'toggle-maximize', 'close'])
const itemTypeSchema = z.enum(['note', 'todo'])
const itemStatusSchema = z.enum(['active', 'archived'])
const todoStatusSchema = z.enum(['pending', 'completed']).nullable()
const prioritySchema = z.enum(['none', 'low', 'medium', 'high'])
const itemQuerySchema = z.object({
  status: itemStatusSchema.optional(),
  type: itemTypeSchema.optional(),
  todoStatus: z.enum(['pending', 'completed']).optional(),
  categoryId: idSchema.nullable().optional(),
  tagId: idSchema.optional(),
  favoriteOnly: z.boolean().optional(),
  search: z.string().max(300).optional(),
  limit: z.number().int().min(1).max(500).optional(),
}).strict()
const createItemSchema = z.object({
  type: itemTypeSchema.optional(),
  title: z.string().max(300).optional(),
  content: z.string().max(200000).optional(),
  categoryId: idSchema.nullable().optional(),
  tagIds: z.array(idSchema).max(50).optional(),
  dueAt: z.string().datetime().nullable().optional(),
}).strict()
const updateItemSchema = createItemSchema.partial().extend({
  priority: prioritySchema.optional(),
  isFavorite: z.boolean().optional(),
  todoStatus: todoStatusSchema.optional(),
  status: itemStatusSchema.optional(),
  expectedRevision: z.number().int().positive().optional(),
}).strict()
const createCategorySchema = z.object({ name: z.string().trim().min(1).max(50), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict()
const createTagSchema = z.object({ name: z.string().trim().min(1).max(50), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional() }).strict()
const reminderAgendaSchema = z.object({ startAt: z.string().datetime(), endAt: z.string().datetime() }).strict()
const parseReminderSchema = z.object({ text: z.string().trim().min(1).max(500), timezone: z.string().trim().min(1).max(100) }).strict()
const createReminderSchema = z.object({
  itemId: idSchema,
  scheduledAt: z.string().datetime(),
  timezone: z.string().trim().min(1).max(100),
  sourceText: z.string().max(500).optional(),
  title: z.string().max(300).optional(),
}).strict()
const snoozeReminderSchema = z.number().int().min(1).max(24 * 60)

export function registerIpcHandlers(options: {
  database: SqliteDatabase
  itemService: ItemService
  reminderService: ReminderService
  reminderScheduler: ReminderScheduler
  windowManager: WindowManager
  isShortcutRegistered: () => boolean
}) {
  ipcMain.handle(IPC_CHANNELS.applicationHealth, (): ApplicationHealth => {
    const databaseHealth = options.database.getHealth()
    return {
      database: 'ready',
      databasePath: databaseHealth.path,
      schemaVersion: databaseHealth.schemaVersion,
      shortcutRegistered: options.isShortcutRegistered(),
    }
  })
  ipcMain.handle(IPC_CHANNELS.windowControl, (_event, action: unknown) => options.windowManager.controlMainWindow(windowControlSchema.parse(action)))
  ipcMain.handle(IPC_CHANNELS.quickCapture, () => options.windowManager.openQuickCapture())
  ipcMain.handle(IPC_CHANNELS.stickyPreview, () => options.windowManager.openStickyPreview())
  ipcMain.handle(IPC_CHANNELS.itemList, (_event, query: unknown) => options.itemService.list(itemQuerySchema.parse(query)))
  ipcMain.handle(IPC_CHANNELS.itemGet, (_event, id: unknown) => options.itemService.get(idSchema.parse(id)))
  ipcMain.handle(IPC_CHANNELS.itemCreate, (_event, input: unknown) => options.itemService.create(createItemSchema.parse(input)))
  ipcMain.handle(IPC_CHANNELS.itemUpdate, (_event, id: unknown, input: unknown) => options.itemService.update(idSchema.parse(id), updateItemSchema.parse(input)))
  ipcMain.handle(IPC_CHANNELS.itemRemove, (_event, id: unknown) => options.itemService.remove(idSchema.parse(id)))
  ipcMain.handle(IPC_CHANNELS.itemRestore, (_event, id: unknown) => options.itemService.restore(idSchema.parse(id)))
  ipcMain.handle(IPC_CHANNELS.categoryList, () => options.itemService.listCategories())
  ipcMain.handle(IPC_CHANNELS.categoryCreate, (_event, input: unknown) => options.itemService.createCategory(createCategorySchema.parse(input)))
  ipcMain.handle(IPC_CHANNELS.tagList, () => options.itemService.listTags())
  ipcMain.handle(IPC_CHANNELS.tagCreate, (_event, input: unknown) => options.itemService.createTag(createTagSchema.parse(input)))
  ipcMain.handle(IPC_CHANNELS.reminderAgenda, (_event, query: unknown) => options.reminderService.listAgenda(reminderAgendaSchema.parse(query)))
  ipcMain.handle(IPC_CHANNELS.reminderParse, (_event, input: unknown) => options.reminderService.parse(parseReminderSchema.parse(input)))
  ipcMain.handle(IPC_CHANNELS.reminderCreate, (_event, input: unknown) => {
    const reminder = options.reminderService.create(createReminderSchema.parse(input))
    options.reminderScheduler.rescan()
    return reminder
  })
  ipcMain.handle(IPC_CHANNELS.reminderComplete, (_event, instanceId: unknown) => options.reminderService.complete(idSchema.parse(instanceId)))
  ipcMain.handle(IPC_CHANNELS.reminderDismiss, (_event, instanceId: unknown) => options.reminderService.dismiss(idSchema.parse(instanceId)))
  ipcMain.handle(IPC_CHANNELS.reminderSnooze, (_event, instanceId: unknown, minutes: unknown) => {
    const reminder = options.reminderService.snooze(idSchema.parse(instanceId), snoozeReminderSchema.parse(minutes))
    options.reminderScheduler.rescan()
    return reminder
  })
}

