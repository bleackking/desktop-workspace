/**
 * 主进程与渲染进程共用的受限 IPC 契约。
 * 仅描述允许调用的业务能力，禁止向渲染进程暴露任意通道或原生对象。
 */
import type {
  BackupDataCounts,
  BackupPreview,
  DataOperationResult,
  DataSafetyStatus,
} from '@shared/dataSafety'
import type {
  Category,
  CreateCategoryInput,
  CreateItemInput,
  DeleteCategoryResult,
  CreateTagInput,
  ItemDetail,
  ItemQuery,
  ItemSummary,
  ReorderCategoriesInput,
  Tag,
  UpdateCategoryInput,
  UpdateItemInput,
} from '@shared/items'
import type {
  CreateReminderInput,
  ReminderAlertPayload,
  ParseReminderInput,
  ReminderAgendaEntry,
  ReminderAgendaQuery,
  ReminderInstance,
  ReminderParseResult,
  ReminderRule,
} from '@shared/reminders'
import type {
  ApplicationSettingsSnapshot,
  MainWindowCloseBehavior,
  QuickCaptureDraft,
  UpdateApplicationSettingsInput,
} from '@shared/settings'
import type { DesktopPetAction, DesktopPetMovePhase } from '@shared/desktopPet'
import type {
  PinnedScreenshotMovePhase,
  PinnedScreenshotView,
  PinnedScreenshotTransformAction,
  PinnedScreenshotZoomDirection,
  ScreenshotOutputInput,
  ScreenshotOutputResult,
  ScreenshotRecognitionTargetsChangedPayload,
  ScreenshotSessionView,
  ScreenshotStartResult,
} from '@shared/screenshot'
import type { StickyWindowState, UpdateStickyWindowInput } from '@shared/stickyWindows'
import type { ThemeBackgroundData, ThemeBackgroundOperationResult } from '@shared/theme'

export const IPC_CHANNELS = {
  applicationHealth: 'application:health',
  applicationUpdateStatusGet: 'application:update:status:get',
  applicationUpdateCheck: 'application:update:check',
  applicationUpdateDownload: 'application:update:download',
  applicationUpdateInstall: 'application:update:install',
  applicationUpdateStatusChanged: 'application:update:status:changed',
  applicationSettingsGet: 'application:settings:get',
  applicationSettingsUpdate: 'application:settings:update',
  applicationSettingsChanged: 'application:settings:changed',
  applicationAppearanceCapabilitiesGet: 'application:appearance-capabilities:get',
  applicationAppearanceCapabilitiesChanged: 'application:appearance-capabilities:changed',
  applicationDataRestored: 'application:data-restored',
  applicationMenuAction: 'application:menu-action',
  themeBackgroundSelect: 'application:theme:background:select',
  themeBackgroundGet: 'application:theme:background:get',
  themeBackgroundRemove: 'application:theme:background:remove',
  dataSafetyStatus: 'data-safety:status',
  backupExport: 'data-safety:backup:export',
  backupSelectRestore: 'data-safety:backup:select-restore',
  backupRestore: 'data-safety:backup:restore',
  dataDirectoryOpen: 'data-safety:directory:data:open',
  dataDirectoryChoose: 'data-safety:directory:data:choose',
  backupDirectoryOpen: 'data-safety:directory:backup:open',
  diagnosticExport: 'data-safety:diagnostics:export',
  markdownExportAll: 'data-safety:markdown:export-all',
  markdownExportItem: 'data-safety:markdown:export-item',
  externalOpen: 'application:external:open',
  windowControl: 'window:control',
  windowMaximizedStateGet: 'window:maximized-state:get',
  windowMaximizedChanged: 'window:maximized:changed',
  windowAppearanceReady: 'window:appearance:ready',
  windowCloseRequested: 'window:close-requested',
  windowCloseDecision: 'window:close-decision',
  quickCapture: 'window:quick-capture',
  quickCaptureHide: 'window:quick-capture:hide',
  categoryManagerOpen: 'window:category-manager:open',
  quickCaptureDraftGet: 'quick-capture:draft:get',
  quickCaptureDraftSave: 'quick-capture:draft:save',
  stickyOpen: 'window:sticky:open',
  stickyClose: 'window:sticky:close',
  stickyStateGet: 'sticky:state:get',
  stickyStateUpdate: 'sticky:state:update',
  screenshotStart: 'screenshot:start',
  screenshotSessionGet: 'screenshot:session:get',
  screenshotRecognitionTargetsChanged: 'screenshot:recognition-targets:changed',
  screenshotFinish: 'screenshot:finish',
  screenshotCancel: 'screenshot:cancel',
  screenshotColorCopy: 'screenshot:color:copy',
  screenshotPinGet: 'screenshot:pin:get',
  screenshotPinClose: 'screenshot:pin:close',
  screenshotPinHide: 'screenshot:pin:hide',
  screenshotPinOpacity: 'screenshot:pin:opacity',
  screenshotPinZoom: 'screenshot:pin:zoom',
  screenshotPinMove: 'screenshot:pin:move',
  screenshotPinTransform: 'screenshot:pin:transform',
  screenshotPinClickThrough: 'screenshot:pin:click-through',
  desktopPetMove: 'desktop-pet:move',
  desktopPetOpenToday: 'desktop-pet:open-today',
  desktopPetOpenSettings: 'desktop-pet:open-settings',
  desktopPetPreview: 'desktop-pet:preview',
  desktopPetActionChanged: 'desktop-pet:action:changed',
  itemList: 'items:list',
  itemGet: 'items:get',
  itemCreate: 'items:create',
  itemUpdate: 'items:update',
  itemRemove: 'items:remove',
  itemRestore: 'items:restore',
  itemPurge: 'items:purge',
  itemChanged: 'items:changed',
  itemRemoved: 'items:removed',
  categoryList: 'organization:categories:list',
  categoryCreate: 'organization:categories:create',
  categoryUpdate: 'organization:categories:update',
  categoryReorder: 'organization:categories:reorder',
  categoryRemove: 'organization:categories:remove',
  categoryChanged: 'organization:categories:changed',
  tagList: 'organization:tags:list',
  tagCreate: 'organization:tags:create',
  reminderAgenda: 'reminders:agenda',
  reminderParse: 'reminders:parse',
  reminderCreate: 'reminders:create',
  reminderComplete: 'reminders:complete',
  reminderDismiss: 'reminders:dismiss',
  reminderSnooze: 'reminders:snooze',
  reminderAgendaChanged: 'reminders:agenda:changed',
  reminderAlertGet: 'reminders:alert:get',
  reminderAlertChanged: 'reminders:alert:changed',
  reminderAlertClose: 'reminders:alert:close',
  reminderRulesList: 'reminders:rules:list',
  reminderRecurringAction: 'reminders:recurring:action',
} as const

export type MainWindowCloseAction = MainWindowCloseBehavior | 'cancel'
export type DesktopPlatform = 'windows' | 'macos' | 'linux'
export type ApplicationMenuAction =
  | 'create-item'
  | 'show-settings'
  | 'show-desktop-pet-settings'
  | 'show-today'

export interface MainWindowCloseDecision {
  action: MainWindowCloseAction
  doNotAskAgain: boolean
}

export type WindowControlAction = 'minimize' | 'toggle-maximize' | 'close'

export interface ApplicationHealth {
  database: 'ready' | 'unavailable'
  databasePath: string
  schemaVersion: number
  shortcutRegistered: boolean
  screenshotShortcutRegistered: boolean
}

/** 当前系统允许应用使用的原生外观能力。 */
export interface ApplicationAppearanceCapabilities {
  supportsTranslucentSidebar: boolean
  prefersReducedTransparency: boolean
}

/** 桌面端更新流程状态，仅传递用户界面展示所需的最小信息。 */
export type ApplicationUpdatePhase =
  | 'idle'
  | 'disabled'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error'

export interface ApplicationUpdateStatus {
  phase: ApplicationUpdatePhase
  currentVersion: string
  availableVersion?: string
  releaseNotes?: string
  progressPercent?: number
  transferredBytes?: number
  totalBytes?: number
  errorMessage?: string
}

export interface DesktopWorkspaceApi {
  app: {
    platform: DesktopPlatform
    getHealth: () => Promise<ApplicationHealth>
    getUpdateStatus: () => Promise<ApplicationUpdateStatus>
    checkForUpdates: () => Promise<ApplicationUpdateStatus>
    downloadUpdate: () => Promise<ApplicationUpdateStatus>
    installUpdate: () => Promise<void>
    onUpdateStatusChanged: (listener: (status: ApplicationUpdateStatus) => void) => () => void
    getSettings: () => Promise<ApplicationSettingsSnapshot>
    updateSettings: (input: UpdateApplicationSettingsInput) => Promise<ApplicationSettingsSnapshot>
    onSettingsChanged: (listener: (snapshot: ApplicationSettingsSnapshot) => void) => () => void
    getAppearanceCapabilities: () => Promise<ApplicationAppearanceCapabilities>
    onAppearanceCapabilitiesChanged: (
      listener: (capabilities: ApplicationAppearanceCapabilities) => void,
    ) => () => void
    onDataRestored: (listener: () => void) => () => void
    onMenuAction: (listener: (action: ApplicationMenuAction) => void) => () => void
    selectThemeBackground: () => Promise<ThemeBackgroundOperationResult>
    getThemeBackground: (updatedAt: number) => Promise<ThemeBackgroundData | null>
    removeThemeBackground: () => Promise<ApplicationSettingsSnapshot>
    openExternal: (url: string) => Promise<void>
  }
  dataSafety: {
    getStatus: () => Promise<DataSafetyStatus>
    exportBackup: () => Promise<DataOperationResult>
    selectRestoreFile: () => Promise<DataOperationResult<BackupPreview>>
    restore: (selectionId: string) => Promise<DataOperationResult<{ counts: BackupDataCounts }>>
    openDataDirectory: () => Promise<DataOperationResult>
    chooseDataDirectory: () => Promise<DataOperationResult<DataDirectoryMigrationResult>>
    openBackupDirectory: () => Promise<DataOperationResult>
    exportDiagnostics: () => Promise<DataOperationResult>
    exportAllMarkdown: () => Promise<DataOperationResult<{ exportedCount: number }>>
    exportItemMarkdown: (itemId: string) => Promise<DataOperationResult<{ exportedCount: number }>>
  }
  items: {
    list: (query: ItemQuery) => Promise<ItemSummary[]>
    get: (id: string) => Promise<ItemDetail | null>
    create: (input: CreateItemInput) => Promise<ItemDetail>
    update: (id: string, input: UpdateItemInput) => Promise<ItemDetail>
    remove: (id: string) => Promise<void>
    restore: (id: string) => Promise<ItemDetail>
    /** 从回收站彻底删除；仅允许已删除条目。 */
    purge: (id: string) => Promise<void>
    onChanged: (listener: (item: ItemDetail) => void) => () => void
    onRemoved: (listener: (itemId: string) => void) => () => void
  }
  organization: {
    listCategories: () => Promise<Category[]>
    createCategory: (input: CreateCategoryInput) => Promise<Category>
    updateCategory: (id: string, input: UpdateCategoryInput) => Promise<Category>
    reorderCategories: (input: ReorderCategoriesInput) => Promise<Category[]>
    removeCategory: (id: string) => Promise<DeleteCategoryResult>
    onCategoriesChanged: (listener: (categories: Category[]) => void) => () => void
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
    getAlert: () => Promise<ReminderAlertPayload | null>
    onAgendaChanged: (listener: () => void) => () => void
    onAlertChanged: (listener: (payload: ReminderAlertPayload) => void) => () => void
    closeAlert: () => Promise<void>
    listRules: (itemId: string) => Promise<ReminderRule[]>
    updateRecurring: (
      ruleId: string,
      action: import('@shared/reminders').RecurringReminderAction,
    ) => Promise<ReminderRule>
  }
  quickCapture: {
    getDraft: () => Promise<QuickCaptureDraft>
    saveDraft: (draft: QuickCaptureDraft) => Promise<void>
  }
  sticky: {
    getState: (itemId: string) => Promise<StickyWindowState>
    updateState: (itemId: string, input: UpdateStickyWindowInput) => Promise<StickyWindowState>
  }
  screenshot: {
    start: () => Promise<ScreenshotStartResult>
    getSession: (sessionId: string) => Promise<ScreenshotSessionView>
    onRecognitionTargetsChanged: (
      listener: (payload: ScreenshotRecognitionTargetsChangedPayload) => void,
    ) => () => void
    finish: (input: ScreenshotOutputInput) => Promise<ScreenshotOutputResult>
    cancel: (sessionId: string) => Promise<void>
    copyColor: (sessionId: string, color: string) => Promise<void>
    getPin: (pinId: string) => Promise<PinnedScreenshotView>
    closePin: (pinId: string) => Promise<void>
    hidePin: (pinId: string) => Promise<void>
    setPinOpacity: (pinId: string, opacity: number) => Promise<void>
    zoomPin: (
      pinId: string,
      direction: PinnedScreenshotZoomDirection,
    ) => Promise<PinnedScreenshotView>
    movePin: (pinId: string, phase: PinnedScreenshotMovePhase) => Promise<void>
    transformPin: (
      pinId: string,
      action: PinnedScreenshotTransformAction,
    ) => Promise<PinnedScreenshotView>
    setPinClickThrough: (pinId: string, enabled: boolean) => Promise<PinnedScreenshotView>
  }
  desktopPet: {
    move: (phase: DesktopPetMovePhase) => Promise<void>
    openToday: () => Promise<void>
    openSettings: () => Promise<void>
    previewAction: (action: DesktopPetAction) => Promise<void>
    onAction: (listener: (action: DesktopPetAction) => void) => () => void
  }
  windows: {
    control: (action: WindowControlAction) => Promise<boolean | void>
    getIsMaximized: () => Promise<boolean>
    appearanceReady: () => Promise<void>
    onMaximizedChanged: (listener: (isMaximized: boolean) => void) => () => void
    resolveClose: (decision: MainWindowCloseDecision) => Promise<void>
    onCloseRequested: (listener: (defaultBehavior: MainWindowCloseBehavior) => void) => () => void
    openQuickCapture: () => Promise<void>
    hideQuickCapture: () => Promise<void>
    openCategoryManager: () => Promise<void>
    openSticky: (itemId: string) => Promise<void>
    closeSticky: (itemId: string) => Promise<void>
  }
}
