let electron = require("electron");
//#region shared/ipc.ts
var IPC_CHANNELS = {
	applicationHealth: "application:health",
	windowControl: "window:control",
	quickCapture: "window:quick-capture",
	stickyPreview: "window:sticky-preview",
	itemList: "items:list",
	itemGet: "items:get",
	itemCreate: "items:create",
	itemUpdate: "items:update",
	itemRemove: "items:remove",
	itemRestore: "items:restore",
	categoryList: "organization:categories:list",
	categoryCreate: "organization:categories:create",
	tagList: "organization:tags:list",
	tagCreate: "organization:tags:create",
	reminderAgenda: "reminders:agenda",
	reminderParse: "reminders:parse",
	reminderCreate: "reminders:create",
	reminderComplete: "reminders:complete",
	reminderDismiss: "reminders:dismiss",
	reminderSnooze: "reminders:snooze"
};
//#endregion
//#region electron/preload.ts
/**
* 预加载脚本：仅暴露共享契约中声明的最小、类型化 API。
*/
electron.contextBridge.exposeInMainWorld("desktopWorkspace", {
	app: { getHealth: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationHealth) },
	items: {
		list: (query) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemList, query),
		get: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemGet, id),
		create: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemCreate, input),
		update: (id, input) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemUpdate, id, input),
		remove: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemRemove, id),
		restore: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemRestore, id)
	},
	organization: {
		listCategories: () => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryList),
		createCategory: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryCreate, input),
		listTags: () => electron.ipcRenderer.invoke(IPC_CHANNELS.tagList),
		createTag: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.tagCreate, input)
	},
	reminders: {
		listAgenda: (query) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderAgenda, query),
		parse: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderParse, input),
		create: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderCreate, input),
		complete: (instanceId) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderComplete, instanceId),
		dismiss: (instanceId) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderDismiss, instanceId),
		snooze: (instanceId, minutes) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderSnooze, instanceId, minutes)
	},
	windows: {
		control: (action) => electron.ipcRenderer.invoke(IPC_CHANNELS.windowControl, action),
		openQuickCapture: () => electron.ipcRenderer.invoke(IPC_CHANNELS.quickCapture),
		openStickyPreview: () => electron.ipcRenderer.invoke(IPC_CHANNELS.stickyPreview)
	}
});
//#endregion
