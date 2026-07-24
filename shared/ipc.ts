/**
 * 主进程与渲染进程共用的受限 IPC 契约。
 * 仅描述允许调用的业务能力，禁止向渲染进程暴露任意通道或原生对象。
 */
import type {
  Category,
  CreateCategoryInput,
  CreateItemInput,
  CreateTagInput,
  ItemDetail,
  ItemQuery,
  ItemSummary,
  Tag,
  UpdateItemInput,
} from './items'
import type {
  CreateReminderInput,
  ParseReminderInput,
  ReminderAgendaEntry,
  ReminderAgendaQuery,
  ReminderInstance,
  ReminderParseResult,
  ReminderRule,
} from './reminders'

export const IPC_CHANNELS = {
  applicationHealth: 'application:health',
  windowControl: 'window:control',
  quickCapture: 'window:quick-capture',
  stickyPreview: 'window:sticky-preview',
  itemList: 'items:list',
  itemGet: 'items:get',
  itemCreate: 'items:create',
  itemUpdate: 'items:update',
  itemRemove: 'items:remove',
  itemRestore: 'items:restore',
  categoryList: 'organization:categories:list',
  categoryCreate: 'organization:categories:create',
  tagList: 'organization:tags:list',
  tagCreate: 'organization:tags:create',
  reminderAgenda: 'reminders:agenda',
  reminderParse: 'reminders:parse',
  reminderCreate: 'reminders:create',
  reminderComplete: 'reminders:complete',
  reminderDismiss: 'reminders:dismiss',
  reminderSnooze: 'reminders:snooze',
} as const

export type WindowControlAction = 'minimize' | 'toggle-maximize' | 'close'

export interface ApplicationHealth {
  database: 'ready' | 'unavailable'
  databasePath: string
  schemaVersion: number
  shortcutRegistered: boolean
}

export interface DesktopWorkspaceApi {
  app: { getHealth: () => Promise<ApplicationHealth> }
  items: {
    list: (query: ItemQuery) => Promise<ItemSummary[]>
    get: (id: string) => Promise<ItemDetail | null>
    create: (input: CreateItemInput) => Promise<ItemDetail>
    update: (id: string, input: UpdateItemInput) => Promise<ItemDetail>
    remove: (id: string) => Promise<void>
    restore: (id: string) => Promise<ItemDetail>
  }
  organization: {
    listCategories: () => Promise<Category[]>
    createCategory: (input: CreateCategoryInput) => Promise<Category>
    listTags: () => Promise<Tag[]>
    createTag: (input: CreateTagInput) => Promise<Tag>
  }
  reminders: {
    listAgenda: (query: ReminderAgendaQuery) => Promise<ReminderAgendaEntry[]>
    parse: (input: ParseReminderInput) => Promise<ReminderParseResult>
    create: (input: CreateReminderInput) => Promise<ReminderRule>
    complete: (instanceId: string) => Promise<void>
    dismiss: (instanceId: string) => Promise<void>
    snooze: (instanceId: string, minutes: number) => Promise<ReminderInstance | null>
  }
  windows: {
    control: (action: WindowControlAction) => Promise<boolean | void>
    openQuickCapture: () => Promise<void>
    openStickyPreview: () => Promise<void>
  }
}

