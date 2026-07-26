/**
 * 应用图标路径解析。
 * 开发环境从 public 目录读取，打包后从渲染产物目录读取。
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

function resolvePublicAssetPath(fileName: string) {
  const packagedAssetPath = path.join(__dirname, '../dist', fileName)
  if (existsSync(packagedAssetPath)) return packagedAssetPath
  return path.join(__dirname, '../public', fileName)
}

/** 返回开发与打包环境均可访问的应用图标路径。 */
export function resolveApplicationIconPath() {
  return resolvePublicAssetPath('tray-icon.ico')
}

/** macOS 菜单栏使用透明模板图标，其他平台沿用彩色应用图标。 */
export function resolveTrayIconPath() {
  return resolvePublicAssetPath(
    process.platform === 'darwin' ? 'tray-iconTemplate.png' : 'tray-icon.ico',
  )
}