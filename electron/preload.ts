/**
 * 预加载脚本：仅暴露共享契约中声明的最小、类型化 API。
 */
import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, type DesktopWorkspaceApi, type WindowControlAction } from '../shared/ipc'

const desktopWorkspaceApi: DesktopWorkspaceApi = {
  app: { getHealth: () => ipcRenderer.invoke(IPC_CHANNELS.applicationHealth) },
  items: {
    list: (query) => ipcRenderer.invoke(IPC_CHANNELS.itemList, query),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemGet, id),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.itemCreate, input),
    update: (id, input) => ipcRenderer.invoke(IPC_CHANNELS.itemUpdate, id, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemRemove, id),
    restore: (id) => ipcRenderer.invoke(IPC_CHANNELS.itemRestore, id),
  },
  organization: {
    listCategories: () => ipcRenderer.invoke(IPC_CHANNELS.categoryList),
    createCategory: (input) => ipcRenderer.invoke(IPC_CHANNELS.categoryCreate, input),
    listTags: () => ipcRenderer.invoke(IPC_CHANNELS.tagList),
    createTag: (input) => ipcRenderer.invoke(IPC_CHANNELS.tagCreate, input),
  },
  reminders: {
    listAgenda: (query) => ipcRenderer.invoke(IPC_CHANNELS.reminderAgenda, query),
    parse: (input) => ipcRenderer.invoke(IPC_CHANNELS.reminderParse, input),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.reminderCreate, input),
    complete: (instanceId) => ipcRenderer.invoke(IPC_CHANNELS.reminderComplete, instanceId),
    dismiss: (instanceId) => ipcRenderer.invoke(IPC_CHANNELS.reminderDismiss, instanceId),
    snooze: (instanceId, minutes) => ipcRenderer.invoke(IPC_CHANNELS.reminderSnooze, instanceId, minutes),
  },
  windows: {
    control: (action: WindowControlAction) => ipcRenderer.invoke(IPC_CHANNELS.windowControl, action),
    openQuickCapture: () => ipcRenderer.invoke(IPC_CHANNELS.quickCapture),
    openStickyPreview: () => ipcRenderer.invoke(IPC_CHANNELS.stickyPreview),
  },
}

contextBridge.exposeInMainWorld('desktopWorkspace', desktopWorkspaceApi)

