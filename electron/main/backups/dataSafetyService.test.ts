/**
 * 备份恢复核心流程测试。
 * 验证无效备份不改写当前数据，以及有效备份能在事务中恢复核心条目。
 */
import { randomUUID } from 'node:crypto'
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { DATABASE_MIGRATIONS } from '../database/migrations'
import { LocalLogger } from '../logging/localLogger'
import { DataSafetyError, DataSafetyService } from './dataSafetyService'

const temporaryDirectories: string[] = []

function createFixture() {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'desktop-workspace-backup-'))
  temporaryDirectories.push(directory)
  const database = new Database(':memory:')
  database.pragma('foreign_keys = ON')
  DATABASE_MIGRATIONS.forEach((migration) => {
    migration.migrate(database)
    database
      .prepare(
        'INSERT OR IGNORE INTO app_migrations (version, description, applied_at) VALUES (?, ?, ?)',
      )
      .run(migration.version, migration.description, new Date().toISOString())
  })
  const logger = new LocalLogger(directory)
  logger.initialize()
  const service = new DataSafetyService(
    database,
    path.join(directory, 'desktop-workspace.db'),
    directory,
    '0.1.0-test',
    4,
    logger,
  )
  return { database, directory, service }
}

function insertItem(database: Database.Database, title: string) {
  const id = randomUUID()
  const now = new Date().toISOString()
  database
    .prepare(`
      INSERT INTO items (
        id, type, title, content, content_format, status, todo_status, priority,
        category_id, is_favorite, due_at, completed_at, created_at, updated_at,
        archived_at, deleted_at, revision
      ) VALUES (
        ?, 'note', ?, '', 'markdown', 'active', NULL, 'none',
        NULL, 0, NULL, NULL, ?, ?, NULL, NULL, 1
      )
    `)
    .run(id, title, now, now)
  return id
}

afterEach(() => {
  temporaryDirectories.splice(0).forEach((directory) => {
    rmSync(directory, { recursive: true, force: true })
  })
})

describe('DataSafetyService', () => {
  it('从有效备份恢复条目并保留恢复前快照', () => {
    const { database, directory, service } = createFixture()
    const itemId = insertItem(database, '备份中的标题')
    const backupPath = path.join(directory, 'backup.json')
    service.exportBackup(backupPath)

    database
      .prepare('UPDATE items SET title = ? WHERE id = ?')
      .run('恢复前的标题', itemId)
    const preview = service.selectRestoreFile(backupPath)
    const result = service.restoreSelected(preview.selectionId)
    const restored = database
      .prepare('SELECT title FROM items WHERE id = ?')
      .get(itemId) as { title: string }

    expect(restored.title).toBe('备份中的标题')
    expect(readFileSync(result.snapshotPath, 'utf8')).toContain('恢复前的标题')
    database.close()
  })

  it('损坏 JSON 不会改写当前条目', () => {
    const { database, directory, service } = createFixture()
    const itemId = insertItem(database, '保持不变')
    const backupPath = path.join(directory, 'invalid.json')
    writeFileSync(backupPath, '{"format":', 'utf8')

    expect(() => service.selectRestoreFile(backupPath)).toThrow(DataSafetyError)
    const current = database
      .prepare('SELECT title FROM items WHERE id = ?')
      .get(itemId) as { title: string }
    expect(current.title).toBe('保持不变')
    database.close()
  })
})
