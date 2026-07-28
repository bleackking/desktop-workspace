/**
 * 数据安全、备份恢复与诊断日志的共享契约。
 * 文件系统路径只用于向用户展示，渲染进程不能自行读写这些目录。
 */
export interface BackupDataCounts {
  items: number
  categories: number
  tags: number
  reminders: number
  stickyWindows: number
}

export interface BackupPreview {
  selectionId: string
  fileName: string
  schemaVersion: number
  appVersion: string
  exportedAt: string
  counts: BackupDataCounts
}

export interface DataSafetyStatus {
  dataDirectory: string
  databasePath: string
  backupDirectory: string
  logDirectory: string
  recentBackupAt: string | null
  recentAutomaticBackupAt: string | null
}

export interface DataDirectoryMigrationResult {
  dataDirectory: string
}

export type DataOperationErrorCode =
  | 'BACKUP_INVALID'
  | 'BACKUP_INCOMPATIBLE'
  | 'BACKUP_EXPORT_FAILED'
  | 'BACKUP_RESTORE_FAILED'
  | 'DIRECTORY_OPEN_FAILED'
  | 'DATA_DIRECTORY_MIGRATION_FAILED'
  | 'DIAGNOSTIC_EXPORT_FAILED'
  | 'MARKDOWN_EXPORT_FAILED'
  | 'UNKNOWN'

export type DataOperationResult<T = never> =
  | {
      status: 'success'
      message: string
      data?: T
    }
  | {
      status: 'cancelled'
      message: string
    }
  | {
      status: 'error'
      code: DataOperationErrorCode
      message: string
    }
