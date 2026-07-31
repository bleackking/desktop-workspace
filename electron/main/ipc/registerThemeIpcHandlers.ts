/**
 * 主题文件 IPC 边界。
 * 文件路径和原始内容只停留在主进程，渲染进程仅接收严格校验后的主题预览。
 */
import { readFile, stat, writeFile } from 'node:fs/promises'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc'
import {
  MAX_THEME_EXPORT_FILE_BYTES,
  THEME_EXPORT_FORMAT,
  THEME_EXPORT_SCHEMA_VERSION,
  type ThemeExportFile,
  type ThemeFileOperationResult,
  type ThemeImportPreview,
  type ThemeScheme,
} from '@shared/theme'
import { themeExportFileSchema, themeSchemeSchema } from '@shared/themeValidation'

const THEME_COVERAGE = [
  '浅色与深色语义颜色',
  '圆角与基础字号',
  '界面密度与阴影',
  '界面动效偏好',
] as const

function getParentWindow(event: Electron.IpcMainInvokeEvent) {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined
}

async function showSaveDialog(
  event: Electron.IpcMainInvokeEvent,
  options: Electron.SaveDialogOptions,
) {
  const parentWindow = getParentWindow(event)
  return parentWindow
    ? dialog.showSaveDialog(parentWindow, options)
    : dialog.showSaveDialog(options)
}

async function showOpenDialog(
  event: Electron.IpcMainInvokeEvent,
  options: Electron.OpenDialogOptions,
) {
  const parentWindow = getParentWindow(event)
  return parentWindow
    ? dialog.showOpenDialog(parentWindow, options)
    : dialog.showOpenDialog(options)
}

function createExportFile(scheme: ThemeScheme): ThemeExportFile | undefined {
  const parsedScheme = themeSchemeSchema.safeParse(scheme)
  if (!parsedScheme.success) return undefined
  return {
    format: THEME_EXPORT_FORMAT,
    schemaVersion: THEME_EXPORT_SCHEMA_VERSION,
    scheme: parsedScheme.data,
  }
}

function createSafeFileName(name: string) {
  const normalized = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/[. ]+$/g, '')
    .trim()
  return `${normalized || 'desktop-workspace-theme'}.json`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function exportTheme(
  event: Electron.IpcMainInvokeEvent,
  scheme: ThemeScheme,
): Promise<ThemeFileOperationResult> {
  const exportFile = createExportFile(scheme)
  if (!exportFile) {
    return {
      status: 'error',
      code: 'INVALID_THEME_FILE',
      message: '当前主题数据不完整，无法导出。',
    }
  }

  const result = await showSaveDialog(event, {
    title: '导出主题',
    buttonLabel: '导出',
    defaultPath: createSafeFileName(exportFile.scheme.name),
    filters: [{ name: 'Desktop Workspace 主题', extensions: ['json'] }],
  })
  if (result.canceled || !result.filePath) {
    return { status: 'cancelled', message: '已取消主题导出。' }
  }

  try {
    const serialized = `${JSON.stringify(exportFile, null, 2)}\n`
    await writeFile(result.filePath, serialized, 'utf8')
    return { status: 'success', message: '主题文件已导出。', data: undefined }
  } catch {
    return {
      status: 'error',
      code: 'THEME_FILE_WRITE_FAILED',
      message: '主题文件写入失败，请检查目标位置后重试。',
    }
  }
}

async function selectThemeImport(
  event: Electron.IpcMainInvokeEvent,
): Promise<ThemeFileOperationResult<ThemeImportPreview>> {
  const result = await showOpenDialog(event, {
    title: '导入主题',
    buttonLabel: '选择主题',
    properties: ['openFile'],
    filters: [{ name: 'Desktop Workspace 主题', extensions: ['json'] }],
  })
  const sourcePath = result.filePaths[0]
  if (result.canceled || !sourcePath) {
    return { status: 'cancelled', message: '已取消主题导入。' }
  }

  try {
    const fileStats = await stat(sourcePath)
    if (!fileStats.isFile() || fileStats.size > MAX_THEME_EXPORT_FILE_BYTES) {
      return {
        status: 'error',
        code: 'THEME_FILE_TOO_LARGE',
        message: '主题文件无效或超过 256 KB，未修改当前设置。',
      }
    }

    const source = await readFile(sourcePath)
    if (source.byteLength > MAX_THEME_EXPORT_FILE_BYTES) {
      return {
        status: 'error',
        code: 'THEME_FILE_TOO_LARGE',
        message: '主题文件超过 256 KB，未修改当前设置。',
      }
    }

    const candidate: unknown = JSON.parse(source.toString('utf8'))
    if (
      isRecord(candidate) &&
      typeof candidate.schemaVersion === 'number' &&
      candidate.schemaVersion !== THEME_EXPORT_SCHEMA_VERSION
    ) {
      return {
        status: 'error',
        code: 'UNSUPPORTED_THEME_VERSION',
        message: '暂不支持此主题文件版本，未修改当前设置。',
      }
    }

    const parsed = themeExportFileSchema.safeParse(candidate)
    if (!parsed.success) {
      return {
        status: 'error',
        code: 'INVALID_THEME_FILE',
        message: '主题文件结构或字段不符合要求，未修改当前设置。',
      }
    }

    const preview: ThemeImportPreview = {
      ...parsed.data,
      scheme: { ...parsed.data.scheme, isBuiltIn: false },
      coverage: THEME_COVERAGE,
    }
    return { status: 'success', message: '主题文件已验证。', data: preview }
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        status: 'error',
        code: 'INVALID_THEME_FILE',
        message: '主题文件不是有效的 JSON，未修改当前设置。',
      }
    }
    return {
      status: 'error',
      code: 'THEME_FILE_READ_FAILED',
      message: '无法读取主题文件，未修改当前设置。',
    }
  }
}

export function registerThemeIpcHandlers() {
  ipcMain.handle(IPC_CHANNELS.themeExport, exportTheme)
  ipcMain.handle(IPC_CHANNELS.themeImportSelect, selectThemeImport)
}
