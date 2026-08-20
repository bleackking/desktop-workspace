/**
 * 系统托盘入口。
 * 托盘只负责平台动作分发，业务规则仍由各领域服务负责。
 */
import { Menu, Tray, nativeImage } from 'electron'
import type { WindowManager } from '../windows/windowManager'
import { resolveTrayIconPath } from './icon'

export interface TrayController {
  instance: Tray
  refresh: () => void
}

export function createTray(
  windowManager: WindowManager,
  startScreenshot: () => void,
  restorePinnedScreenshots: () => void,
  quitApplication: () => void,
): TrayController {
  const trayIcon = nativeImage.createFromPath(resolveTrayIconPath())

  const tray = new Tray(trayIcon)
  tray.setToolTip('桌面工作台')
  const refresh = () => {
    const desktopPet = windowManager.getDesktopPetSettings()
    const menuItems: Electron.MenuItemConstructorOptions[] = [
      { label: '工作台', click: () => windowManager.showMainWindow() },
      { label: '快速记录', click: () => windowManager.openQuickCapture() },
      { label: '截图', click: startScreenshot },
      { label: '恢复全部贴图', click: restorePinnedScreenshots },
      { type: 'separator' },
      {
        label: desktopPet.enabled ? '隐藏桌面宠物' : '显示桌面宠物',
        click: () => windowManager.toggleDesktopPet(),
      },
      ...(desktopPet.clickThrough
        ? [
            {
              label: '恢复桌面宠物鼠标交互',
              click: () => windowManager.restoreDesktopPetInteraction(),
            },
          ]
        : []),
      {
        label: '桌面宠物设置',
        click: () =>
          windowManager.dispatchApplicationMenuAction('show-desktop-pet-settings'),
      },
      { type: 'separator' },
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
    ]
    tray.setContextMenu(Menu.buildFromTemplate(menuItems))
  }
  refresh()
  if (process.platform !== 'darwin') {
    tray.on('click', () => windowManager.showMainWindow())
  }
  return { instance: tray, refresh }
}
