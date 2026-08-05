/** 主题背景 IPC 边界，文件路径只停留在主进程。 */
import { readFile, stat } from 'node:fs/promises'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import { MAX_THEME_BACKGROUND_BYTES, type ThemeBackgroundMime } from '@shared/theme'
import type { ApplicationSettingsSnapshot } from '@shared/settings'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { WindowManager } from '../windows/windowManager'

function detectMime(bytes: Uint8Array): ThemeBackgroundMime | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return 'image/png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (
    String.fromCharCode(...bytes.slice(0, 6)) === 'GIF87a' ||
    String.fromCharCode(...bytes.slice(0, 6)) === 'GIF89a'
  )
    return 'image/gif'
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp'
  return null
}
function parent(event: Electron.IpcMainInvokeEvent) {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined
}
export function registerThemeIpcHandlers(options: {
  settingsService: ApplicationSettingsService
  windowManager: WindowManager
  getSettingsSnapshot: () => ApplicationSettingsSnapshot
}) {
  ipcMain.handle(IPC_CHANNELS.themeBackgroundSelect, async (event) => {
    const result = parent(event)
      ? await dialog.showOpenDialog(parent(event)!, {
          title: '选择背景图',
          properties: ['openFile'],
          filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }],
        })
      : await dialog.showOpenDialog({
          title: '选择背景图',
          properties: ['openFile'],
          filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }],
        })
    const filePath = result.filePaths[0]
    if (result.canceled || !filePath)
      return { status: 'cancelled', message: '已取消选择背景图。' } as const
    try {
      const file = await stat(filePath)
      if (!file.isFile() || file.size > MAX_THEME_BACKGROUND_BYTES)
        return { status: 'error', message: '背景图无效或超过 10 MB。' } as const
      const bytes = await readFile(filePath)
      const mime = detectMime(bytes)
      if (!mime)
        return { status: 'error', message: '仅支持 JPEG、PNG、WebP 或 GIF 图片。' } as const
      const background = options.settingsService.saveThemeBackground(
        filePath.split(/[\\/]/).pop() || 'background',
        mime,
        bytes,
      )
      const snapshot = options.getSettingsSnapshot()
      options.windowManager.broadcastSettingsChanged(snapshot)
      return { status: 'success', message: '背景图已更新。', data: background } as const
    } catch {
      return { status: 'error', message: '无法读取背景图，请重新选择。' } as const
    }
  })
  ipcMain.handle(IPC_CHANNELS.themeBackgroundGet, (_event, updatedAt: unknown) =>
    typeof updatedAt === 'number' ? options.settingsService.getThemeBackground(updatedAt) : null,
  )
  ipcMain.handle(IPC_CHANNELS.themeBackgroundRemove, () => {
    options.settingsService.removeThemeBackground()
    const snapshot = options.getSettingsSnapshot()
    options.windowManager.broadcastSettingsChanged(snapshot)
    return snapshot
  })
}
