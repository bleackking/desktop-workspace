/**
 * 应用图标路径解析。
 * 开发环境从 public 目录读取，打包后从渲染产物目录读取。
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/** 返回开发与打包环境均可访问的应用图标路径。 */
export function resolveApplicationIconPath() {
  const packagedIconPath = path.join(__dirname, '../dist/tray-icon.ico')
  if (existsSync(packagedIconPath)) return packagedIconPath
  return path.join(__dirname, '../public/tray-icon.ico')
}