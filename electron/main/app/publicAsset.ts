/**
 * public 静态资源路径解析。
 * 开发环境直接读取源码资源，打包后读取渲染产物中的同名文件。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from 'electron'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export function resolvePublicAssetPath(fileName: string) {
  const assetDirectory = app.isPackaged ? '../dist' : '../public'
  return path.join(__dirname, assetDirectory, fileName)
}
