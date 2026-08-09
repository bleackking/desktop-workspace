/**
 * 系统托盘入口。
 * 托盘只负责平台动作分发，业务规则仍由各领域服务负责。
 */
import { Menu, Tray, nativeImage } from 'electron'
import type { WindowManager } from '../windows/windowManager'
import { resolveTrayIconPath } from './icon'

export function createTray(
  windowManager: WindowManager,
  startScreenshot: () => void,
  restorePinnedScreenshots: () => void,
  quitApplication: () => void,
) {
  const trayIcon = nativeImage.createFromPath(resolveTrayIconPath())

  const tray = new Tray(trayIcon)
  tray.setToolTip('桌面工作台')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: '工作台', click: () => windowManager.showMainWindow() },
      { label: '快速记录', click: () => windowManager.openQuickCapture() },
      { label: '截图', click: startScreenshot },
      { label: '恢复全部贴图', click: restorePinnedScreenshots },
      {
        label: '今日事项',
        click: () => windowManager.dispatchApplicationMenuAction('show-today'),
      },
      {
        label: '设置',
        click: () => windowManager.dispatchApplicationMenuAction('show-settings'),
      },
      { type: 'separator' },
      { label: '退出', click: quitApplication },
    ]),
  )
  if (process.platform !== 'darwin') {
    tray.on('click', () => windowManager.showMainWindow())
  }
  return tray
}
