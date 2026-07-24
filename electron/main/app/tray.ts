/**
 * 系统托盘入口。
 * 托盘只负责平台动作分发，业务规则仍由各领域服务负责。
 */
import { Menu, Tray, nativeImage } from 'electron'
import { resolveApplicationIconPath } from './icon'
import type { WindowManager } from '../windows/windowManager'

export function createTray(windowManager: WindowManager, quitApplication: () => void) {
  const tray = new Tray(nativeImage.createFromPath(resolveApplicationIconPath()))
  tray.setToolTip('Desktop Workspace')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示工作台', click: () => windowManager.showMainWindow() },
    { label: '快速记录', click: () => windowManager.openQuickCapture() },
    { label: '今日事项', click: () => windowManager.showMainWindow() },
    { label: '便签技术样例', click: () => windowManager.openStickyPreview() },
    { type: 'separator' },
    { label: '退出', click: quitApplication },
  ]))
  tray.on('click', () => windowManager.showMainWindow())
  return tray
}