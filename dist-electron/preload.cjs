let electron = require("electron");
//#region shared/ipc.ts
var IPC_CHANNELS = {
	applicationHealth: "application:health",
	applicationUpdateStatusGet: "application:update:status:get",
	applicationUpdateCheck: "application:update:check",
	applicationUpdateDownload: "application:update:download",
	applicationUpdateInstall: "application:update:install",
	applicationUpdateStatusChanged: "application:update:status:changed",
	applicationSettingsGet: "application:settings:get",
	applicationSettingsUpdate: "application:settings:update",
	applicationSettingsChanged: "application:settings:changed",
	applicationAppearanceCapabilitiesGet: "application:appearance-capabilities:get",
	applicationAppearanceCapabilitiesChanged: "application:appearance-capabilities:changed",
	applicationDataRestored: "application:data-restored",
	applicationMenuAction: "application:menu-action",
	themeBackgroundSelect: "application:theme:background:select",
	themeBackgroundGet: "application:theme:background:get",
	themeBackgroundRemove: "application:theme:background:remove",
	dataSafetyStatus: "data-safety:status",
	backupExport: "data-safety:backup:export",
	backupSelectRestore: "data-safety:backup:select-restore",
	backupRestore: "data-safety:backup:restore",
	dataDirectoryOpen: "data-safety:directory:data:open",
	dataDirectoryChoose: "data-safety:directory:data:choose",
	backupDirectoryOpen: "data-safety:directory:backup:open",
	diagnosticExport: "data-safety:diagnostics:export",
	markdownExportAll: "data-safety:markdown:export-all",
	markdownExportItem: "data-safety:markdown:export-item",
	externalOpen: "application:external:open",
	windowControl: "window:control",
	windowMaximizedStateGet: "window:maximized-state:get",
	windowMaximizedChanged: "window:maximized:changed",
	windowAppearanceReady: "window:appearance:ready",
	windowCloseRequested: "window:close-requested",
	windowCloseDecision: "window:close-decision",
	quickCapture: "window:quick-capture",
	quickCaptureHide: "window:quick-capture:hide",
	categoryManagerOpen: "window:category-manager:open",
	quickCaptureDraftGet: "quick-capture:draft:get",
	quickCaptureDraftSave: "quick-capture:draft:save",
	stickyOpen: "window:sticky:open",
	stickyClose: "window:sticky:close",
	stickyStateGet: "sticky:state:get",
	stickyStateUpdate: "sticky:state:update",
	itemList: "items:list",
	itemGet: "items:get",
	itemCreate: "items:create",
	itemUpdate: "items:update",
	itemRemove: "items:remove",
	itemRestore: "items:restore",
	itemPurge: "items:purge",
	itemChanged: "items:changed",
	itemRemoved: "items:removed",
	categoryList: "organization:categories:list",
	categoryCreate: "organization:categories:create",
	categoryUpdate: "organization:categories:update",
	categoryReorder: "organization:categories:reorder",
	categoryRemove: "organization:categories:remove",
	categoryChanged: "organization:categories:changed",
	tagList: "organization:tags:list",
	tagCreate: "organization:tags:create",
	reminderAgenda: "reminders:agenda",
	reminderParse: "reminders:parse",
	reminderCreate: "reminders:create",
	reminderComplete: "reminders:complete",
	reminderDismiss: "reminders:dismiss",
	reminderSnooze: "reminders:snooze",
	reminderAgendaChanged: "reminders:agenda:changed",
	reminderAlertGet: "reminders:alert:get",
	reminderAlertChanged: "reminders:alert:changed",
	reminderAlertClose: "reminders:alert:close",
	reminderRulesList: "reminders:rules:list",
	reminderRecurringAction: "reminders:recurring:action"
};
//#endregion
//#region electron/preload.ts
/**
* 预加载脚本：仅暴露共享契约中声明的最小、类型化 API。
*/
function resolveDesktopPlatform() {
	if (process.platform === "darwin") return "macos";
	if (process.platform === "win32") return "windows";
	return "linux";
}
var desktopWorkspaceApi = {
	app: {
		platform: resolveDesktopPlatform(),
		getHealth: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationHealth),
		getUpdateStatus: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateStatusGet),
		checkForUpdates: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateCheck),
		downloadUpdate: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateDownload),
		installUpdate: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationUpdateInstall),
		onUpdateStatusChanged: (listener) => {
			const handler = (_event, status) => listener(status);
			electron.ipcRenderer.on(IPC_CHANNELS.applicationUpdateStatusChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.applicationUpdateStatusChanged, handler);
		},
		getSettings: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationSettingsGet),
		updateSettings: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationSettingsUpdate, input),
		onSettingsChanged: (listener) => {
			const handler = (_event, snapshot) => listener(snapshot);
			electron.ipcRenderer.on(IPC_CHANNELS.applicationSettingsChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.applicationSettingsChanged, handler);
		},
		getAppearanceCapabilities: () => electron.ipcRenderer.invoke(IPC_CHANNELS.applicationAppearanceCapabilitiesGet),
		onAppearanceCapabilitiesChanged: (listener) => {
			const handler = (_event, capabilities) => listener(capabilities);
			electron.ipcRenderer.on(IPC_CHANNELS.applicationAppearanceCapabilitiesChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.applicationAppearanceCapabilitiesChanged, handler);
		},
		onDataRestored: (listener) => {
			const handler = () => listener();
			electron.ipcRenderer.on(IPC_CHANNELS.applicationDataRestored, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.applicationDataRestored, handler);
		},
		onMenuAction: (listener) => {
			const handler = (_event, action) => listener(action);
			electron.ipcRenderer.on(IPC_CHANNELS.applicationMenuAction, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.applicationMenuAction, handler);
		},
		selectThemeBackground: () => electron.ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundSelect),
		getThemeBackground: (updatedAt) => electron.ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundGet, updatedAt),
		removeThemeBackground: () => electron.ipcRenderer.invoke(IPC_CHANNELS.themeBackgroundRemove),
		openExternal: (url) => electron.ipcRenderer.invoke(IPC_CHANNELS.externalOpen, url)
	},
	dataSafety: {
		getStatus: () => electron.ipcRenderer.invoke(IPC_CHANNELS.dataSafetyStatus),
		exportBackup: () => electron.ipcRenderer.invoke(IPC_CHANNELS.backupExport),
		selectRestoreFile: () => electron.ipcRenderer.invoke(IPC_CHANNELS.backupSelectRestore),
		restore: (selectionId) => electron.ipcRenderer.invoke(IPC_CHANNELS.backupRestore, selectionId),
		openDataDirectory: () => electron.ipcRenderer.invoke(IPC_CHANNELS.dataDirectoryOpen),
		chooseDataDirectory: () => electron.ipcRenderer.invoke(IPC_CHANNELS.dataDirectoryChoose),
		openBackupDirectory: () => electron.ipcRenderer.invoke(IPC_CHANNELS.backupDirectoryOpen),
		exportDiagnostics: () => electron.ipcRenderer.invoke(IPC_CHANNELS.diagnosticExport),
		exportAllMarkdown: () => electron.ipcRenderer.invoke(IPC_CHANNELS.markdownExportAll),
		exportItemMarkdown: (itemId) => electron.ipcRenderer.invoke(IPC_CHANNELS.markdownExportItem, itemId)
	},
	items: {
		list: (query) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemList, query),
		get: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemGet, id),
		create: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemCreate, input),
		update: (id, input) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemUpdate, id, input),
		remove: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemRemove, id),
		restore: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemRestore, id),
		purge: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.itemPurge, id),
		onChanged: (listener) => {
			const handler = (_event, item) => listener(item);
			electron.ipcRenderer.on(IPC_CHANNELS.itemChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.itemChanged, handler);
		},
		onRemoved: (listener) => {
			const handler = (_event, itemId) => listener(itemId);
			electron.ipcRenderer.on(IPC_CHANNELS.itemRemoved, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.itemRemoved, handler);
		}
	},
	organization: {
		listCategories: () => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryList),
		createCategory: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryCreate, input),
		updateCategory: (id, input) => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryUpdate, id, input),
		reorderCategories: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryReorder, input),
		removeCategory: (id) => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryRemove, id),
		onCategoriesChanged(listener) {
			const handler = (_event, categories) => {
				listener(categories);
			};
			electron.ipcRenderer.on(IPC_CHANNELS.categoryChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.categoryChanged, handler);
		},
		listTags: () => electron.ipcRenderer.invoke(IPC_CHANNELS.tagList),
		createTag: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.tagCreate, input)
	},
	reminders: {
		listAgenda: (query) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderAgenda, query),
		parse: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderParse, input),
		create: (input) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderCreate, input),
		complete: (instanceId) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderComplete, instanceId),
		dismiss: (instanceId) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderDismiss, instanceId),
		snooze: (instanceId, minutes) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderSnooze, instanceId, minutes),
		getAlert: () => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderAlertGet),
		onAlertChanged: (listener) => {
			const handler = (_event, payload) => listener(payload);
			electron.ipcRenderer.on(IPC_CHANNELS.reminderAlertChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.reminderAlertChanged, handler);
		},
		onAgendaChanged: (listener) => {
			const handler = () => listener();
			electron.ipcRenderer.on(IPC_CHANNELS.reminderAgendaChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.reminderAgendaChanged, handler);
		},
		closeAlert: () => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderAlertClose),
		listRules: (itemId) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderRulesList, itemId),
		updateRecurring: (ruleId, action) => electron.ipcRenderer.invoke(IPC_CHANNELS.reminderRecurringAction, ruleId, action)
	},
	quickCapture: {
		getDraft: () => electron.ipcRenderer.invoke(IPC_CHANNELS.quickCaptureDraftGet),
		saveDraft: (draft) => electron.ipcRenderer.invoke(IPC_CHANNELS.quickCaptureDraftSave, draft)
	},
	sticky: {
		getState: (itemId) => electron.ipcRenderer.invoke(IPC_CHANNELS.stickyStateGet, itemId),
		updateState: (itemId, input) => electron.ipcRenderer.invoke(IPC_CHANNELS.stickyStateUpdate, itemId, input)
	},
	windows: {
		control: (action) => electron.ipcRenderer.invoke(IPC_CHANNELS.windowControl, action),
		getIsMaximized: () => electron.ipcRenderer.invoke(IPC_CHANNELS.windowMaximizedStateGet),
		appearanceReady: () => electron.ipcRenderer.invoke(IPC_CHANNELS.windowAppearanceReady),
		onMaximizedChanged: (listener) => {
			const handler = (_event, isMaximized) => listener(isMaximized);
			electron.ipcRenderer.on(IPC_CHANNELS.windowMaximizedChanged, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.windowMaximizedChanged, handler);
		},
		resolveClose: (decision) => electron.ipcRenderer.invoke(IPC_CHANNELS.windowCloseDecision, decision),
		onCloseRequested: (listener) => {
			const handler = (_event, defaultBehavior) => listener(defaultBehavior);
			electron.ipcRenderer.on(IPC_CHANNELS.windowCloseRequested, handler);
			return () => electron.ipcRenderer.removeListener(IPC_CHANNELS.windowCloseRequested, handler);
		},
		openQuickCapture: () => electron.ipcRenderer.invoke(IPC_CHANNELS.quickCapture),
		hideQuickCapture: () => electron.ipcRenderer.invoke(IPC_CHANNELS.quickCaptureHide),
		openCategoryManager: () => electron.ipcRenderer.invoke(IPC_CHANNELS.categoryManagerOpen),
		openSticky: (itemId) => electron.ipcRenderer.invoke(IPC_CHANNELS.stickyOpen, itemId),
		closeSticky: (itemId) => electron.ipcRenderer.invoke(IPC_CHANNELS.stickyClose, itemId)
	}
};
electron.contextBridge.exposeInMainWorld("desktopWorkspace", desktopWorkspaceApi);
//#endregion
