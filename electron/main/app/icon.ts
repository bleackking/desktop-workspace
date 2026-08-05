/**
 * 应用图标路径解析。
 * 开发环境从 public 目录读取，打包后从渲染产物目录读取统一的固定色彩图标。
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

/** 返回开发与打包环境均可访问的固定应用图标路径。 */
export function resolveApplicationIconPath() {
  return resolvePublicAssetPath('application-icon.png')
}

/** 托盘与窗口统一使用同一张固定色彩图标，不随主题切换。 */
export function resolveTrayIconPath() {
  return resolveApplicationIconPath()
}
