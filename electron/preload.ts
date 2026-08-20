/**
 * 预加载脚本：仅暴露共享契约中声明的最小、类型化 API。
 */
import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, type DesktopWorkspaceApi, type WindowControlAction } from '@shared/ipc'

function resolveDesktopPlatform(): DesktopWorkspaceApi['app']['platform'] {
  if (process.platform === 'darwin') return 'macos'
  if (process.platform === 'win32') return 'windows'
  return 'linux'
}

const desktopWorkspaceApi: DesktopWorkspaceApi = {
  app: {
    platform: resolveDesktopPlatform(),
    getHealth: () => ipcRenderer.invoke(IPC_CHANNELS.applicationHealth),
    getUpdateStatus: () => ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateStatusGet),
    checkForUpdates: () => ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateCheck),
    downloadUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateDownload),
    installUpdate: () => ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateInstall),
    onUpdateStatusChanged: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, status: Parameters<typeof listener>[0]) =>
        listener(status)
      ipcRenderer.on(IPC_CHANNELS.applicationUpdateStatusChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.applicationUpdateStatusChanged, handler)
    },
    getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.applicationSettingsGet),
    updateSettings: (input) => ipcRenderer.invoke(IPC_CHANNELS.applicationSettingsUpdate, input),
    onSettingsChanged: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        snapshot: Parameters<typeof listener>[0],
      ) => listener(snapshot)
      ipcRenderer.on(IPC_CHANNELS.applicationSettingsChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.applicationSettingsChanged, handler)
    },
    getAppearanceCapabilities: () =>
      ipcRenderer.invoke(IPC_CHANNELS.applicationAppearanceCapabilitiesGet),
    onAppearanceCapabilitiesChanged: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        capabilities: Parameters<typeof listener>[0],
      ) => listener(capabilities)
      ipcRenderer.on(IPC_CHANNELS.applicationAppearanceCapabilitiesChanged, handler)
      return () =>
        ipcRenderer.removeListener(
          IPC_CHANNELS.applicationAppearanceCapabilitiesChanged,
          handler,
        )
    },
    onDataRestored: (listener) => {
      const handler = () => listener()
      ipcRenderer.on(IPC_CHANNELS.applicationDataRestored, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.applicationDataRestored, handler)
    },
    onMenuAction: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, action: Parameters<typeof listener>[0]) =>
        listener(action)
      ipcRenderer.on(IPC_CHANNELS.applicationMenuAction, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.applicationMenuAction, handler)
    },
    selectThemeBackground: () => ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundSelect),
    getThemeBackground: (updatedAt) => ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundGet, updatedAt),
    removeThemeBackground: () => ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundRemove),
    openExternal: (url) => ipcRenderer.invoke(IPC_CHANNELS.externalOpen, url),
  },
  dataSafety: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.dataSafetyStatus),
    exportBackup: () => ipcRenderer.invoke(IPC_CHANNELS.backupExport),
    selectRestoreFile: () => ipcRenderer.invoke(IPC_CHANNELS.backupSelectRestore),
    restore: (selectionId) => ipcRenderer.invoke(IPC_CHANNELS.backupRestore, selectionId),
    openDataDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.dataDirectoryOpen),
    chooseDataDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.dataDirectoryChoose),
    openBackupDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.backupDirectoryOpen),
    exportDiagnostics: () => ipcRenderer.invoke(IPC_CHANNELS.diagnosticExport),
    exportAllMarkdown: () => ipcRenderer.invoke(IPC_CHANNELS.markdownExportAll),
    exportItemMarkdown: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.markdownExportItem, itemId),
  },
  items: {
    list: (query) => ipcRenderer.invoke(IPC_CHANNELS.itemList, query),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemGet, id),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.itemCreate, input),
    update: (id, input) => ipcRenderer.invoke(IPC_CHANNELS.itemUpdate, id, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemRemove, id),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemRestore, id),
    purge: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemPurge, id),
    onChanged: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, item: Parameters<typeof listener>[0]) =>
        listener(item)
      ipcRenderer.on(IPC_CHANNELS.itemChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.itemChanged, handler)
    },
    onRemoved: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, itemId: Parameters<typeof listener>[0]) =>
        listener(itemId)
      ipcRenderer.on(IPC_CHANNELS.itemRemoved, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.itemRemoved, handler)
    },
  },
  organization: {
    listCategories: () => ipcRenderer.invoke(IPC_CHANNELS.categoryList),
    createCategory: (input) => ipcRenderer.invoke(IPC_CHANNELS.categoryCreate, input),
    updateCategory: (id, input) => ipcRenderer.invoke(IPC_CHANNELS.categoryUpdate, id, input),
    reorderCategories: (input) => ipcRenderer.invoke(IPC_CHANNELS.categoryReorder, input),
    removeCategory: (id) => ipcRenderer.invoke(IPC_CHANNELS.categoryRemove, id),
    onCategoriesChanged(listener) {
      const handler = (_event: Electron.IpcRendererEvent, categories: Parameters<typeof listener>[0]) => {
        listener(categories)
      }
      ipcRenderer.on(IPC_CHANNELS.categoryChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.categoryChanged, handler)
    },
    listTags: () => ipcRenderer.invoke(IPC_CHANNELS.tagList),
    createTag: (input) => ipcRenderer.invoke(IPC_CHANNELS.tagCreate, input),
  },
  reminders: {
    listAgenda: (query) => ipcRenderer.invoke(IPC_CHANNELS.reminderAgenda, query),
    parse: (input) => ipcRenderer.invoke(IPC_CHANNELS.reminderParse, input),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.reminderCreate, input),
    complete: (instanceId) => ipcRenderer.invoke(IPC_CHANNELS.reminderComplete, instanceId),
    dismiss: (instanceId) => ipcRenderer.invoke(IPC_CHANNELS.reminderDismiss, instanceId),
    snooze: (instanceId, minutes) =>
      ipcRenderer.invoke(IPC_CHANNELS.reminderSnooze, instanceId, minutes),
    getAlert: () => ipcRenderer.invoke(IPC_CHANNELS.reminderAlertGet),
    onAlertChanged: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: Parameters<typeof listener>[0],
      ) => listener(payload)
      ipcRenderer.on(IPC_CHANNELS.reminderAlertChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.reminderAlertChanged, handler)
    },
    onAgendaChanged: (listener) => {
      const handler = () => listener()
      ipcRenderer.on(IPC_CHANNELS.reminderAgendaChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.reminderAgendaChanged, handler)
    },
    closeAlert: () => ipcRenderer.invoke(IPC_CHANNELS.reminderAlertClose),
    listRules: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.reminderRulesList, itemId),
    updateRecurring: (ruleId, action) =>
      ipcRenderer.invoke(IPC_CHANNELS.reminderRecurringAction, ruleId, action),
  },
  quickCapture: {
    getDraft: () => ipcRenderer.invoke(IPC_CHANNELS.quickCaptureDraftGet),
    saveDraft: (draft) => ipcRenderer.invoke(IPC_CHANNELS.quickCaptureDraftSave, draft),
  },
  sticky: {
    getState: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.stickyStateGet, itemId),
    updateState: (itemId, input) =>
      ipcRenderer.invoke(IPC_CHANNELS.stickyStateUpdate, itemId, input),
  },
  screenshot: {
    start: () => ipcRenderer.invoke(IPC_CHANNELS.screenshotStart),
    getSession: (sessionId) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotSessionGet, sessionId),
    onRecognitionTargetsChanged: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: Parameters<typeof listener>[0],
      ) => listener(payload)
      ipcRenderer.on(IPC_CHANNELS.screenshotRecognitionTargetsChanged, handler)
      return () =>
        ipcRenderer.removeListener(IPC_CHANNELS.screenshotRecognitionTargetsChanged, handler)
    },
    finish: (input) => ipcRenderer.invoke(IPC_CHANNELS.screenshotFinish, input),
    cancel: (sessionId) => ipcRenderer.invoke(IPC_CHANNELS.screenshotCancel, sessionId),
    copyColor: (sessionId, color) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotColorCopy, sessionId, color),
    getPin: (pinId) => ipcRenderer.invoke(IPC_CHANNELS.screenshotPinGet, pinId),
    closePin: (pinId) => ipcRenderer.invoke(IPC_CHANNELS.screenshotPinClose, pinId),
    hidePin: (pinId) => ipcRenderer.invoke(IPC_CHANNELS.screenshotPinHide, pinId),
    setPinOpacity: (pinId, opacity) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotPinOpacity, pinId, opacity),
    zoomPin: (pinId, direction) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotPinZoom, pinId, direction),
    movePin: (pinId, phase) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotPinMove, pinId, phase),
    transformPin: (pinId, action) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotPinTransform, pinId, action),
    setPinClickThrough: (pinId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotPinClickThrough, pinId, enabled),
  },
  desktopPet: {
    move: (phase) => ipcRenderer.invoke(IPC_CHANNELS.desktopPetMove, phase),
    openToday: () => ipcRenderer.invoke(IPC_CHANNELS.desktopPetOpenToday),
    openSettings: () => ipcRenderer.invoke(IPC_CHANNELS.desktopPetOpenSettings),
    previewAction: (action) => ipcRenderer.invoke(IPC_CHANNELS.desktopPetPreview, action),
    onAction: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        action: Parameters<typeof listener>[0],
      ) => listener(action)
      ipcRenderer.on(IPC_CHANNELS.desktopPetActionChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.desktopPetActionChanged, handler)
    },
  },
  windows: {
    control: (action: WindowControlAction) =>
      ipcRenderer.invoke(IPC_CHANNELS.windowControl, action),
    getIsMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.windowMaximizedStateGet),
    appearanceReady: () => ipcRenderer.invoke(IPC_CHANNELS.windowAppearanceReady),
    onMaximizedChanged: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, isMaximized: boolean) =>
        listener(isMaximized)
      ipcRenderer.on(IPC_CHANNELS.windowMaximizedChanged, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.windowMaximizedChanged, handler)
    },
    resolveClose: (decision) => ipcRenderer.invoke(IPC_CHANNELS.windowCloseDecision, decision),
    onCloseRequested: (listener) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        defaultBehavior: Parameters<typeof listener>[0],
      ) => listener(defaultBehavior)
      ipcRenderer.on(IPC_CHANNELS.windowCloseRequested, handler)
      return () => ipcRenderer.removeListener(IPC_CHANNELS.windowCloseRequested, handler)
    },
    openQuickCapture: () => ipcRenderer.invoke(IPC_CHANNELS.quickCapture),
    hideQuickCapture: () => ipcRenderer.invoke(IPC_CHANNELS.quickCaptureHide),
    openCategoryManager: () => ipcRenderer.invoke(IPC_CHANNELS.categoryManagerOpen),
    openSticky: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.stickyOpen, itemId),
    closeSticky: (itemId) => ipcRenderer.invoke(IPC_CHANNELS.stickyClose, itemId),
  },
}

contextBridge.exposeInMainWorld('desktopWorkspace', desktopWorkspaceApi)
