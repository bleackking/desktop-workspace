let electron = require("electron");
//#region electron/preload.ts
/**
* 预加载脚本
*/
electron.contextBridge.exposeInMainWorld("electronAPI", { getAppVersion: () => electron.ipcRenderer.invoke("get-app-version") });
//#endregion
