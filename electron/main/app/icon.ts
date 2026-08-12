/**
 * 应用图标路径解析。
 * 开发环境从 public 目录读取，打包后从渲染产物目录读取统一的固定色彩图标。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from 'electron'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function resolvePublicAssetPath(fileName: string) {
  const assetDirectory = app.isPackaged ? '../dist' : '../public'
  return path.join(__dirname, assetDirectory, fileName)
}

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
