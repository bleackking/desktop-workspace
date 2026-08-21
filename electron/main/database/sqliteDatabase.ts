/**
 * SQLite 连接与迁移管理。
 * 原生驱动使用 createRequire 在主进程运行时加载，避免 Vite 内联后丢失 CommonJS 的 __dirname。
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type BetterSqlite3 from 'better-sqlite3'
import type { LocalLogger } from '../logging/localLogger'
import { DATABASE_MIGRATIONS } from './migrations'

const require = createRequire(import.meta.url)
const Database = require('better-sqlite3') as typeof BetterSqlite3

export interface DatabaseHealth {
  path: string
  schemaVersion: number
}

export interface DatabaseInitializationProgressUpdate {
  message: string
  progress: number
}

type DatabaseInitializationProgress = (
  update: DatabaseInitializationProgressUpdate,
) => void

const DATABASE_PROGRESS = {
  connectionReady: 0.1,
  migrationPlanReady: 0.2,
  snapshotStart: 0.2,
  snapshotComplete: 0.65,
  migrationStart: 0.65,
  migrationComplete: 0.9,
  healthCheckComplete: 1,
} as const

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export class SqliteDatabase {
  private database: BetterSqlite3.Database | undefined
  private databasePath = ''

  constructor(private readonly logger?: LocalLogger) {}

  async initialize(
    userDataPath: string,
    onProgress?: DatabaseInitializationProgress,
  ): Promise<DatabaseHealth> {
    const reportProgress = (update: DatabaseInitializationProgressUpdate) => {
      try {
        onProgress?.({ ...update, progress: clampProgress(update.progress) })
      } catch {
        // 启动反馈失败不能影响数据库迁移和数据安全边界。
      }
    }
    const databaseDirectory = path.join(userDataPath, 'database')
    mkdirSync(databaseDirectory, { recursive: true })
    this.databasePath = path.join(databaseDirectory, 'desktop-workspace.db')
    this.database = new Database(this.databasePath)
    this.database.pragma('journal_mode = WAL')
    this.database.pragma('foreign_keys = ON')
    this.database.pragma('busy_timeout = 5000')
    reportProgress({
      message: '正在准备本地数据…',
      progress: DATABASE_PROGRESS.connectionReady,
    })
    await this.runMigrations(userDataPath, reportProgress)
    this.database.prepare('SELECT 1').get()
    const schemaVersion = this.getSchemaVersion()
    reportProgress({
      message: '本地数据校验完成…',
      progress: DATABASE_PROGRESS.healthCheckComplete,
    })
    return { path: this.databasePath, schemaVersion }
  }

  getConnection(): BetterSqlite3.Database {
    if (!this.database) throw new Error('数据库尚未初始化')
    return this.database
  }

  getHealth(): DatabaseHealth {
    return { path: this.databasePath, schemaVersion: this.getSchemaVersion() }
  }

  close() {
    this.database?.close()
    this.database = undefined
  }

  private async runMigrations(
    userDataPath: string,
    reportProgress: DatabaseInitializationProgress,
  ) {
    const database = this.getConnection()
    // 迁移记录表是迁移系统的引导结构，首次启动必须先建立再查询版本。
    database.exec(`
      CREATE TABLE IF NOT EXISTS app_migrations (
        version INTEGER PRIMARY KEY,
        description TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `)
    const executedVersions = new Set(
      database
        .prepare('SELECT version FROM app_migrations')
        .all()
        .map((row) => Number((row as { version: number }).version)),
    )
    const pendingMigrations = DATABASE_MIGRATIONS.filter(
      (migration) => !executedVersions.has(migration.version),
    )

    reportProgress({
      message: pendingMigrations.length ? '正在完成数据升级…' : '正在加载本地数据…',
      progress: DATABASE_PROGRESS.migrationPlanReady,
    })

    // 已有数据库升级前先生成 SQLite 快照，迁移失败时保留人工回滚入口。
    if (executedVersions.size && pendingMigrations.length) {
      reportProgress({
        message: '正在保护现有数据…',
        progress: DATABASE_PROGRESS.snapshotStart,
      })
      const backupDirectory = path.join(userDataPath, 'backups')
      mkdirSync(backupDirectory, { recursive: true })
      const backupPath = path.join(
        backupDirectory,
        `before-migration-v${pendingMigrations[0]?.version}-${new Date()
          .toISOString()
          .replace(/[:.]/g, '-')}.db`,
      )
      await database.backup(backupPath, {
        progress: (info) => {
          const totalPages = Math.max(0, info.totalPages)
          const completedPages = Math.max(
            0,
            totalPages - Math.max(0, info.remainingPages),
          )
          const backupFraction = totalPages > 0 ? completedPages / totalPages : 1
          reportProgress({
            message: '正在保护现有数据…',
            progress:
              DATABASE_PROGRESS.snapshotStart +
              clampProgress(backupFraction) *
                (DATABASE_PROGRESS.snapshotComplete - DATABASE_PROGRESS.snapshotStart),
          })
          return 100
        },
      })
      reportProgress({
        message: '本地数据保护完成…',
        progress: DATABASE_PROGRESS.snapshotComplete,
      })
      this.logger?.info('database.migration.snapshot-created', {
        currentVersion: Math.max(...executedVersions),
        targetVersion: pendingMigrations.at(-1)?.version ?? 0,
      })
    } else {
      // 没有升级前快照时，数据库已完成可量化的保护阶段，直接进入迁移阶段。
      reportProgress({
        message: pendingMigrations.length ? '正在完成数据升级…' : '正在加载本地数据…',
        progress: DATABASE_PROGRESS.migrationStart,
      })
    }

    const migrationCount = pendingMigrations.length
    let completedMigrations = 0
    for (const migration of pendingMigrations) {
      try {
        reportProgress({
          message: '正在完成数据升级…',
          progress:
            migrationCount > 0
              ? DATABASE_PROGRESS.migrationStart +
                (completedMigrations / migrationCount) *
                  (DATABASE_PROGRESS.migrationComplete - DATABASE_PROGRESS.migrationStart)
              : DATABASE_PROGRESS.migrationComplete,
        })
        const applyMigration = database.transaction(() => {
          migration.migrate(database)
          database
            .prepare(
              'INSERT INTO app_migrations (version, description, applied_at) VALUES (?, ?, ?)',
            )
            .run(migration.version, migration.description, new Date().toISOString())
        })
        applyMigration()
        completedMigrations += 1
        reportProgress({
          message: '正在完成数据升级…',
          progress:
            DATABASE_PROGRESS.migrationStart +
            (completedMigrations / migrationCount) *
              (DATABASE_PROGRESS.migrationComplete - DATABASE_PROGRESS.migrationStart),
        })
        this.logger?.info('database.migration.completed', {
          version: migration.version,
        })
      } catch (error) {
        this.logger?.error('database.migration.failed', error, {
          version: migration.version,
        })
        throw error
      }
    }

    if (migrationCount === 0) {
      reportProgress({
        message: '正在加载本地数据…',
        progress: DATABASE_PROGRESS.migrationComplete,
      })
    }
  }

  private getSchemaVersion() {
    if (!this.database) return 0
    const row = this.database.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM app_migrations').get() as { version: number }
    return row.version
  }
}
