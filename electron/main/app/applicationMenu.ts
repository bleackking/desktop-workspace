/**
 * macOS 原生应用菜单与程序坞菜单。
 * 菜单动作统一交给窗口管理器转发，避免菜单层直接依赖渲染进程状态。
 */
import { app, Menu, type MenuItemConstructorOptions } from 'electron'
import type { ApplicationMenuAction } from '@shared/ipc'
import { APPLICATION_NAME } from './applicationIdentity'
import type { WindowManager } from '../windows/windowManager'

export function configureMacOSApplicationMenus(
  windowManager: WindowManager,
  startScreenshot: () => void,
  restorePinnedScreenshots: () => void,
) {
  if (process.platform !== 'darwin') return

  const dispatch = (action: ApplicationMenuAction) => {
    windowManager.dispatchApplicationMenuAction(action)
  }
  const template: MenuItemConstructorOptions[] = [
    {
      label: APPLICATION_NAME,
      submenu: [
        { role: 'about', label: `关于${APPLICATION_NAME}` },
        { type: 'separator' },
        {
          label: '设置…',
          accelerator: 'Command+,',
          click: () => dispatch('show-settings'),
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide', label: `隐藏${APPLICATION_NAME}` },
        { role: 'hideOthers', label: '隐藏其他应用' },
        { role: 'unhide', label: '全部显示' },
        { type: 'separator' },
        { role: 'quit', label: `退出${APPLICATION_NAME}` },
      ],
    },
    {
      label: '文件',
      submenu: [
        {
          label: '新建笔记',
          accelerator: 'Command+N',
          click: () => dispatch('create-item'),
        },
        {
          label: '显示今日',
          accelerator: 'Command+1',
          click: () => dispatch('show-today'),
        },
        { label: '截图', click: startScreenshot },
        { label: '恢复全部贴图', click: restorePinnedScreenshots },
        { type: 'separator' },
        { role: 'close', label: '关闭窗口' },
      ],
    },
    { role: 'editMenu', label: '编辑' },
    { role: 'windowMenu', label: '窗口' },
  ]

  app.setAboutPanelOptions({
    applicationName: APPLICATION_NAME,
    applicationVersion: app.getVersion(),
    version: app.getVersion(),
    copyright: '© 2026 Desktop Workspace',
  })
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
  app.dock?.setMenu(
    Menu.buildFromTemplate([
      { label: '显示工作台', click: () => dispatch('show-today') },
      { label: '新建笔记', click: () => dispatch('create-item') },
      { label: '快速记录', click: () => windowManager.openQuickCapture() },
      { label: '截图', click: startScreenshot },
      { label: '恢复全部贴图', click: restorePinnedScreenshots },
      { type: 'separator' },
      { label: '设置…', click: () => dispatch('show-settings') },
    ]),
  )
}
