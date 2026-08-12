/**
 * 应用图标路径解析。
 * 窗口与托盘根据平台读取对应的固定图标资源。
 */
import { resolvePublicAssetPath } from './publicAsset'

/** 返回开发与打包环境均可访问的固定应用图标路径。 */
export function resolveApplicationIconPath() {
  return resolvePublicAssetPath('application-icon.png')
}

/** 按平台返回适合系统通知区域尺寸与主题的托盘图标。 */
export function resolveTrayIconPath() {
  if (process.platform === 'win32') return resolvePublicAssetPath('tray-icon.ico')
  if (process.platform === 'darwin') return resolvePublicAssetPath('tray-iconTemplate.png')
  return resolveApplicationIconPath()
}
