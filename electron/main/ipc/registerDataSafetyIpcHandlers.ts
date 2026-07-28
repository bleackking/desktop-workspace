/**
 * 数据安全 IPC 边界。
 * 文件选择、目录打开和日志导出均由主进程执行，渲染进程只接收结构化结果。
 */
import path from 'node:path'
import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS } from '@shared/ipc'
import type {
  BackupPreview,
  DataDirectoryMigrationResult,
  DataOperationResult,
} from '@shared/dataSafety'
import { DataSafetyError, type DataSafetyService } from '../backups/dataSafetyService'
import type { LocalLogger } from '../logging/localLogger'
import type { DataDirectoryService } from '../services/dataDirectoryService'

const selectionIdSchema = z.string().uuid()
const itemIdSchema = z.string().uuid()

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

function createErrorResult(error: unknown, fallbackMessage: string): DataOperationResult {
  if (error instanceof DataSafetyError) {
    return { status: 'error', code: error.code, message: error.message }
  }
  return { status: 'error', code: 'UNKNOWN', message: fallbackMessage }
}

export function registerDataSafetyIpcHandlers(options: {
  dataSafetyService: DataSafetyService
  dataDirectoryService: DataDirectoryService
  logger: LocalLogger
  applicationVersion: string
  schemaVersion: number
  onRestored: () => void
  onDataDirectoryChanged: () => void
}) {
  ipcMain.handle(IPC_CHANNELS.dataSafetyStatus, () => options.dataSafetyService.getStatus())

  const handleMarkdownExport = async (event: Electron.IpcMainInvokeEvent, itemId?: string) => {
    try {
      const result = await showOpenDialog(event, {
        title: itemId ? '导出当前 Markdown 条目' : '批量导出 Markdown 条目',
        buttonLabel: '选择导出目录',
        properties: ['openDirectory', 'createDirectory'],
      })
      const targetDirectory = result.filePaths[0]
      if (result.canceled || !targetDirectory) {
        return {
          status: 'cancelled',
          message: '已取消 Markdown 导出。',
        } satisfies DataOperationResult<{ exportedCount: number }>
      }

      const exported = options.dataSafetyService.exportMarkdown(targetDirectory, itemId)
      return {
        status: 'success',
        message: itemId
          ? '当前条目已导出为 Markdown。'
          : `已导出 ${exported.exportedCount} 个 Markdown 文件。`,
        data: exported,
      } satisfies DataOperationResult<{ exportedCount: number }>
    } catch (error) {
      options.logger.error('markdown.export.failed', error)
      return {
        status: 'error',
        code: 'MARKDOWN_EXPORT_FAILED',
        message: 'Markdown 导出失败，请检查目标目录后重试。',
      } satisfies DataOperationResult<{ exportedCount: number }>
    }
  }

  ipcMain.handle(IPC_CHANNELS.markdownExportAll, (event) => handleMarkdownExport(event))
  ipcMain.handle(IPC_CHANNELS.markdownExportItem, (event, itemId: unknown) =>
    handleMarkdownExport(event, itemIdSchema.parse(itemId)),
  )

  ipcMain.handle(IPC_CHANNELS.backupExport, async (event) => {
    try {
      const result = await showSaveDialog(event, {
        title: '导出完整数据备份',
        defaultPath: path.join(
          options.dataSafetyService.backupDirectory,
          `desktop-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`,
        ),
        filters: [{ name: 'JSON 备份', extensions: ['json'] }],
      })
      if (result.canceled || !result.filePath) {
        return {
          status: 'cancelled',
          message: '已取消导出，数据未发生变化。',
        } satisfies DataOperationResult
      }

      options.dataSafetyService.exportBackup(result.filePath)
      return {
        status: 'success',
        message: '完整 JSON 备份已导出。',
      } satisfies DataOperationResult
    } catch (error) {
      options.logger.error('backup.export.failed', error)
      return createErrorResult(error, '备份导出失败，请检查保存位置后重试。')
    }
  })

  ipcMain.handle(IPC_CHANNELS.backupSelectRestore, async (event) => {
    try {
      const result = await showOpenDialog(event, {
        title: '选择要恢复的备份',
        properties: ['openFile'],
        filters: [{ name: 'JSON 备份', extensions: ['json'] }],
      })
      const filePath = result.filePaths[0]
      if (result.canceled || !filePath) {
        return {
          status: 'cancelled',
          message: '已取消选择，当前数据未发生变化。',
        } satisfies DataOperationResult<BackupPreview>
      }

      return {
        status: 'success',
        message: '备份校验通过，请确认覆盖风险。',
        data: options.dataSafetyService.selectRestoreFile(filePath),
      } satisfies DataOperationResult<BackupPreview>
    } catch (error) {
      options.logger.error('backup.validation.failed', error)
      return createErrorResult(error, '备份校验失败，当前数据未发生任何变化。')
    }
  })

  ipcMain.handle(IPC_CHANNELS.backupRestore, (_event, selectionId: unknown) => {
    try {
      const restored = options.dataSafetyService.restoreSelected(
        selectionIdSchema.parse(selectionId),
      )
      options.onRestored()
      return {
        status: 'success',
        message: '数据恢复完成，恢复前快照已保存在备份目录。',
        data: { counts: restored.counts },
      } satisfies DataOperationResult<{ counts: BackupPreview['counts'] }>
    } catch (error) {
      options.logger.error('backup.restore.request-failed', error)
      return createErrorResult(error, '恢复未完成，原有数据保持不变，请导出诊断日志后重试。')
    }
  })

  ipcMain.handle(IPC_CHANNELS.dataDirectoryOpen, async () => {
    const errorMessage = await shell.openPath(options.dataSafetyService.getStatus().dataDirectory)
    return errorMessage
      ? ({
          status: 'error',
          code: 'DIRECTORY_OPEN_FAILED',
          message: '无法打开数据目录，请复制路径后手动访问。',
        } satisfies DataOperationResult)
      : ({
          status: 'success',
          message: '数据目录已打开。',
        } satisfies DataOperationResult)
  })

  ipcMain.handle(IPC_CHANNELS.dataDirectoryChoose, async (event) => {
    try {
      const result = await showOpenDialog(event, {
        title: '选择应用本地数据目录',
        buttonLabel: '使用此文件夹',
        properties: ['openDirectory', 'createDirectory'],
      })
      const targetDirectory = result.filePaths[0]
      if (result.canceled || !targetDirectory) {
        return {
          status: 'cancelled',
          message: '已取消更改数据目录，当前数据未发生变化。',
        } satisfies DataOperationResult<DataDirectoryMigrationResult>
      }

      const dataDirectory = await options.dataDirectoryService.migrate(targetDirectory)
      options.onDataDirectoryChanged()
      return {
        status: 'success',
        message: '数据目录已迁移，应用正在重启。',
        data: { dataDirectory },
      } satisfies DataOperationResult<DataDirectoryMigrationResult>
    } catch (error) {
      options.logger.error('data-directory.migration.request-failed', error)
      return {
        status: 'error',
        code: 'DATA_DIRECTORY_MIGRATION_FAILED',
        message:
          error instanceof Error
            ? `数据目录迁移失败：${error.message}`
            : '数据目录迁移失败，当前数据仍保留在原目录。',
      } satisfies DataOperationResult<DataDirectoryMigrationResult>
    }
  })
  ipcMain.handle(IPC_CHANNELS.backupDirectoryOpen, async () => {
    const errorMessage = await shell.openPath(options.dataSafetyService.backupDirectory)
    return errorMessage
      ? ({
          status: 'error',
          code: 'DIRECTORY_OPEN_FAILED',
          message: '无法打开备份目录，请复制路径后手动访问。',
        } satisfies DataOperationResult)
      : ({
          status: 'success',
          message: '备份目录已打开。',
        } satisfies DataOperationResult)
  })

  ipcMain.handle(IPC_CHANNELS.diagnosticExport, async (event) => {
    try {
      const result = await showSaveDialog(event, {
        title: '导出脱敏诊断日志',
        defaultPath: path.join(
          options.dataSafetyService.backupDirectory,
          `desktop-workspace-diagnostics-${new Date().toISOString().slice(0, 10)}.json`,
        ),
        filters: [{ name: 'JSON 诊断日志', extensions: ['json'] }],
      })
      if (result.canceled || !result.filePath) {
        return {
          status: 'cancelled',
          message: '已取消导出诊断日志。',
        } satisfies DataOperationResult
      }

      options.logger.exportDiagnosticBundle(result.filePath, {
        applicationVersion: options.applicationVersion,
        schemaVersion: options.schemaVersion,
        platform: process.platform,
        architecture: process.arch,
      })
      options.logger.info('diagnostics.exported')
      return {
        status: 'success',
        message: '脱敏诊断日志已导出。',
      } satisfies DataOperationResult
    } catch (error) {
      options.logger.error('diagnostics.export.failed', error)
      return {
        status: 'error',
        code: 'DIAGNOSTIC_EXPORT_FAILED',
        message: '诊断日志导出失败，请检查保存位置后重试。',
      } satisfies DataOperationResult
    }
  })
}
