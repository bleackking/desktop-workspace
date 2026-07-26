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

export class SqliteDatabase {
  private database: BetterSqlite3.Database | undefined
  private databasePath = ''

  constructor(private readonly logger?: LocalLogger) {}

  async initialize(userDataPath: string): Promise<DatabaseHealth> {
    const databaseDirectory = path.join(userDataPath, 'database')
    mkdirSync(databaseDirectory, { recursive: true })
    this.databasePath = path.join(databaseDirectory, 'desktop-workspace.db')
    this.database = new Database(this.databasePath)
    this.database.pragma('journal_mode = WAL')
    this.database.pragma('foreign_keys = ON')
    this.database.pragma('busy_timeout = 5000')
    await this.runMigrations(userDataPath)
    this.database.prepare('SELECT 1').get()
    return { path: this.databasePath, schemaVersion: this.getSchemaVersion() }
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

  private async runMigrations(userDataPath: string) {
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

    // 已有数据库升级前先生成 SQLite 快照，迁移失败时保留人工回滚入口。
    if (executedVersions.size && pendingMigrations.length) {
      const backupDirectory = path.join(userDataPath, 'backups')
      mkdirSync(backupDirectory, { recursive: true })
      const backupPath = path.join(
        backupDirectory,
        `before-migration-v${pendingMigrations[0]?.version}-${new Date()
          .toISOString()
          .replace(/[:.]/g, '-')}.db`,
      )
      await database.backup(backupPath)
      this.logger?.info('database.migration.snapshot-created', {
        currentVersion: Math.max(...executedVersions),
        targetVersion: pendingMigrations.at(-1)?.version ?? 0,
      })
    }

    for (const migration of pendingMigrations) {
      try {
        const applyMigration = database.transaction(() => {
          migration.migrate(database)
          database
            .prepare(
              'INSERT INTO app_migrations (version, description, applied_at) VALUES (?, ?, ?)',
            )
            .run(migration.version, migration.description, new Date().toISOString())
        })
        applyMigration()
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
  }

  private getSchemaVersion() {
    if (!this.database) return 0
    const row = this.database.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM app_migrations').get() as { version: number }
    return row.version
  }
}
