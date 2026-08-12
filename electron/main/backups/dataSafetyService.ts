/**
 * 本地数据安全服务。
 * 负责完整 JSON 备份、导入校验、恢复前快照和单事务恢复。
 */
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
import { z } from 'zod'
import type {
  BackupDataCounts,
  BackupPreview,
  DataOperationErrorCode,
  DataSafetyStatus,
} from '@shared/dataSafety'
import { categoryIconNames } from '@shared/items'
import type { LocalLogger } from '../logging/localLogger'

const BACKUP_FORMAT = 'desktop-workspace-backup'
const BACKUP_FORMAT_VERSION = 1
const MAX_BACKUP_BYTES = 100 * 1024 * 1024
const AUTOMATIC_BACKUP_PREFIX = 'automatic-backup-'

const nullableIsoDateSchema = z.string().datetime().nullable()
const booleanIntegerSchema = z.union([z.literal(0), z.literal(1)])

const categoryRowSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    color: z.string(),
    icon: z.enum(categoryIconNames).default('briefcase'),
    sort_order: z.number().int(),
    created_at: z.string().datetime(),
    updated_at: z.string().datetime(),
  })
  .strict()
const tagRowSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    normalized_name: z.string(),
    color: z.string().nullable(),
    created_at: z.string().datetime(),
    updated_at: z.string().datetime(),
  })
  .strict()
const itemRowSchema = z
  .object({
    id: z.string().uuid(),
    type: z.enum(['note', 'todo']),
    title: z.string(),
    content: z.string(),
    content_format: z.literal('markdown'),
    status: z.enum(['active', 'archived', 'deleted']),
    todo_status: z.enum(['pending', 'completed']).nullable(),
    priority: z.enum(['none', 'low', 'medium', 'high']),
    category_id: z.string().uuid().nullable(),
    is_favorite: booleanIntegerSchema,
    due_at: nullableIsoDateSchema,
    scheduled_start_at: nullableIsoDateSchema,
    scheduled_end_at: nullableIsoDateSchema,
    completed_at: nullableIsoDateSchema,
    created_at: z.string().datetime(),
    updated_at: z.string().datetime(),
    archived_at: nullableIsoDateSchema,
    deleted_at: nullableIsoDateSchema,
    revision: z.number().int().positive(),
  })
  .strict()
const itemTagRowSchema = z
  .object({
    item_id: z.string().uuid(),
    tag_id: z.string().uuid(),
    created_at: z.string().datetime(),
  })
  .strict()
const reminderRuleRowSchema = z
  .object({
    id: z.string().uuid(),
    item_id: z.string().uuid(),
    kind: z.enum(['once', 'recurring']),
    timezone: z.string(),
    scheduled_at: nullableIsoDateSchema,
    recurrence_json: z.string().nullable(),
    status: z.enum(['active', 'paused', 'cancelled', 'completed']),
    source_text: z.string().nullable(),
    parse_snapshot: z.string().nullable(),
    next_trigger_at: nullableIsoDateSchema,
    created_at: z.string().datetime(),
    updated_at: z.string().datetime(),
  })
  .strict()
const reminderInstanceRowSchema = z
  .object({
    id: z.string().uuid(),
    rule_id: z.string().uuid(),
    item_id: z.string().uuid(),
    trigger_at: z.string().datetime(),
    status: z.enum([
      'scheduled',
      'fired',
      'completed',
      'dismissed',
      'snoozed',
      'cancelled',
      'missed',
    ]),
    fired_at: nullableIsoDateSchema,
    handled_at: nullableIsoDateSchema,
    snoozed_from_id: z.string().uuid().nullable(),
    notification_key: z.string(),
    created_at: z.string().datetime(),
    updated_at: z.string().datetime(),
  })
  .strict()
const settingRowSchema = z
  .object({
    key: z.string(),
    value_json: z.string().refine((value) => {
      try {
        JSON.parse(value)
        return true
      } catch {
        return false
      }
    }),
    updated_at: z.string().datetime(),
  })
  .strict()
const stickyWindowRowSchema = z
  .object({
    id: z.string().uuid(),
    item_id: z.string().uuid(),
    x: z.number().int().nullable(),
    y: z.number().int().nullable(),
    width: z.number().int().min(220),
    height: z.number().int().min(140),
    display_id: z.string().nullable(),
    always_on_top: booleanIntegerSchema,
    opacity: z.number().min(0.45).max(1),
    theme: z.enum(['yellow', 'blue', 'green', 'pink', 'white']),
    is_minimal: booleanIntegerSchema,
    is_open: booleanIntegerSchema,
    updated_at: z.string().datetime(),
  })
  .strict()

const backupDocumentSchema = z
  .object({
    format: z.literal(BACKUP_FORMAT),
    formatVersion: z.literal(BACKUP_FORMAT_VERSION),
    schemaVersion: z.number().int().positive(),
    appVersion: z.string().min(1),
    exportedAt: z.string().datetime(),
    data: z
      .object({
        categories: z.array(categoryRowSchema),
        tags: z.array(tagRowSchema),
        items: z.array(itemRowSchema),
        itemTags: z.array(itemTagRowSchema),
        reminderRules: z.array(reminderRuleRowSchema),
        reminderInstances: z.array(reminderInstanceRowSchema),
        settings: z.array(settingRowSchema),
        stickyWindowStates: z.array(stickyWindowRowSchema),
      })
      .strict(),
  })
  .strict()

type BackupDocument = z.infer<typeof backupDocumentSchema>

export class DataSafetyError extends Error {
  constructor(
    readonly code: DataOperationErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'DataSafetyError'
  }
}

export class DataSafetyService {
  readonly backupDirectory: string
  private readonly pendingRestores = new Map<string, BackupDocument>()

  constructor(
    private readonly database: Database.Database,
    private readonly databasePath: string,
    private readonly dataDirectory: string,
    private readonly applicationVersion: string,
    private readonly schemaVersion: number,
    private readonly logger: LocalLogger,
  ) {
    this.backupDirectory = path.join(dataDirectory, 'backups')
    mkdirSync(this.backupDirectory, { recursive: true })
  }

  getStatus(): DataSafetyStatus {
    return {
      dataDirectory: this.dataDirectory,
      databasePath: this.databasePath,
      backupDirectory: this.backupDirectory,
      logDirectory: this.logger.directory,
      recentBackupAt: this.getRecentBackupAt(),
      recentAutomaticBackupAt: this.getRecentBackupAt(AUTOMATIC_BACKUP_PREFIX),
    }
  }

  exportBackup(targetPath: string) {
    const document = this.createBackupDocument()
    writeFileSync(targetPath, JSON.stringify(document, null, 2), 'utf8')
    this.logger.info('backup.exported', {
      schemaVersion: document.schemaVersion,
      itemCount: document.data.items.length,
      reminderCount: document.data.reminderRules.length,
    })
  }

  createAutomaticBackup(retentionCount: number) {
    const document = this.createBackupDocument()
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const targetPath = path.join(
      this.backupDirectory,
      `${AUTOMATIC_BACKUP_PREFIX}${timestamp}.json`,
    )
    writeFileSync(targetPath, JSON.stringify(document, null, 2), 'utf8')
    this.rotateAutomaticBackups(retentionCount)
    this.logger.info('backup.automatic.completed', {
      retentionCount,
      schemaVersion: document.schemaVersion,
      itemCount: document.data.items.length,
    })
    return targetPath
  }

  exportMarkdown(targetDirectory: string, itemId?: string) {
    mkdirSync(targetDirectory, { recursive: true })
    const rows = this.database
      .prepare(
        `
        SELECT items.*, categories.name AS category_name
        FROM items
        LEFT JOIN categories ON categories.id = items.category_id
        WHERE items.status <> 'deleted'
          AND (? IS NULL OR items.id = ?)
        ORDER BY items.updated_at DESC
      `,
      )
      .all(itemId ?? null, itemId ?? null) as Record<string, unknown>[]
    if (itemId && !rows.length) {
      throw new DataSafetyError('MARKDOWN_EXPORT_FAILED', '要导出的条目不存在或已删除。')
    }

    const tagStatement = this.database.prepare(`
      SELECT tags.name
      FROM tags
      INNER JOIN item_tags ON item_tags.tag_id = tags.id
      WHERE item_tags.item_id = ?
      ORDER BY tags.name COLLATE NOCASE
    `)

    for (const row of rows) {
      const tags = tagStatement
        .all(String(row.id))
        .map((tag) => String((tag as { name: string }).name))
      const title = String(row.title || '')
      const content = String(row.content || '')
      const fallbackTitle = content
        .split(/\r?\n/)
        .find((line) => line.trim())
        ?.trim()
      const displayTitle = title || fallbackTitle || '未命名条目'
      const frontmatter = [
        '---',
        `title: ${JSON.stringify(displayTitle)}`,
        `type: ${String(row.type)}`,
        `status: ${String(row.status)}`,
        `category: ${JSON.stringify(row.category_name ?? null)}`,
        `tags: ${JSON.stringify(tags)}`,
        `scheduledStartAt: ${JSON.stringify(row.scheduled_start_at ?? null)}`,
        `scheduledEndAt: ${JSON.stringify(row.scheduled_end_at ?? null)}`,
        `createdAt: ${JSON.stringify(row.created_at)}`,
        `updatedAt: ${JSON.stringify(row.updated_at)}`,
        '---',
        '',
      ].join('\n')
      const fileName = `${sanitizeMarkdownFileName(displayTitle)}-${String(row.id).slice(0, 8)}.md`
      writeFileSync(
        path.join(targetDirectory, fileName),
        `${frontmatter}${content}${content.endsWith('\n') ? '' : '\n'}`,
        'utf8',
      )
    }

    this.logger.info('markdown.exported', {
      exportedCount: rows.length,
      scope: itemId ? 'single' : 'all',
    })
    return { exportedCount: rows.length }
  }
  selectRestoreFile(filePath: string): BackupPreview {
    if (!existsSync(filePath) || statSync(filePath).size > MAX_BACKUP_BYTES) {
      throw new DataSafetyError('BACKUP_INVALID', '备份文件不存在或超过 100 MB，请重新选择。')
    }

    let source: unknown
    try {
      source = JSON.parse(readFileSync(filePath, 'utf8')) as unknown
    } catch {
      throw new DataSafetyError(
        'BACKUP_INVALID',
        '无法读取该文件，请选择由桌面工作台导出的完整 JSON 备份。',
      )
    }

    const parsed = backupDocumentSchema.safeParse(source)
    if (!parsed.success) {
      throw new DataSafetyError(
        'BACKUP_INVALID',
        '备份结构不完整或字段无效，当前数据未发生任何变化。',
      )
    }
    if (parsed.data.schemaVersion !== this.schemaVersion) {
      throw new DataSafetyError(
        'BACKUP_INCOMPATIBLE',
        `备份数据库版本为 ${parsed.data.schemaVersion}，当前应用仅支持版本 ${this.schemaVersion}。`,
      )
    }

    const selectionId = randomUUID()
    this.pendingRestores.clear()
    this.pendingRestores.set(selectionId, parsed.data)
    this.logger.info('backup.validated', {
      schemaVersion: parsed.data.schemaVersion,
      itemCount: parsed.data.data.items.length,
    })
    return {
      selectionId,
      fileName: path.basename(filePath),
      schemaVersion: parsed.data.schemaVersion,
      appVersion: parsed.data.appVersion,
      exportedAt: parsed.data.exportedAt,
      counts: this.getCounts(parsed.data),
    }
  }

  restoreSelected(selectionId: string) {
    const document = this.pendingRestores.get(selectionId)
    if (!document) {
      throw new DataSafetyError('BACKUP_INVALID', '恢复确认已过期，请重新选择备份文件。')
    }

    const snapshotPath = path.join(
      this.backupDirectory,
      `before-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
    )
    const currentDocument = this.createBackupDocument()
    writeFileSync(snapshotPath, JSON.stringify(currentDocument, null, 2), 'utf8')

    const restore = this.database.transaction(() => {
      this.database.exec(`
        DELETE FROM reminder_instances;
        DELETE FROM reminder_rules;
        DELETE FROM sticky_window_states;
        DELETE FROM item_tags;
        DELETE FROM items;
        DELETE FROM tags;
        DELETE FROM categories;
        DELETE FROM settings;
      `)
      this.restoreCategories(document)
      this.restoreTags(document)
      this.restoreItems(document)
      this.restoreItemTags(document)
      this.restoreReminderRules(document)
      this.restoreReminderInstances(document)
      this.restoreSettings(document)
      this.restoreStickyWindowStates(document)
    })

    try {
      restore()
      this.pendingRestores.delete(selectionId)
      this.logger.info('backup.restored', {
        schemaVersion: document.schemaVersion,
        itemCount: document.data.items.length,
        reminderCount: document.data.reminderRules.length,
      })
      return { snapshotPath, counts: this.getCounts(document) }
    } catch (error) {
      this.logger.error('backup.restore.failed', error, {
        schemaVersion: document.schemaVersion,
      })
      throw new DataSafetyError(
        'BACKUP_RESTORE_FAILED',
        '恢复未完成，事务已自动回滚，原有数据保持不变。',
      )
    }
  }

  private createBackupDocument(): BackupDocument {
    return backupDocumentSchema.parse({
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: this.schemaVersion,
      appVersion: this.applicationVersion,
      exportedAt: new Date().toISOString(),
      data: {
        categories: this.database.prepare('SELECT * FROM categories').all(),
        tags: this.database.prepare('SELECT * FROM tags').all(),
        items: this.database.prepare('SELECT * FROM items').all(),
        itemTags: this.database.prepare('SELECT * FROM item_tags').all(),
        reminderRules: this.database.prepare('SELECT * FROM reminder_rules').all(),
        reminderInstances: this.database.prepare('SELECT * FROM reminder_instances').all(),
        settings: this.database.prepare('SELECT * FROM settings').all(),
        stickyWindowStates: this.database.prepare('SELECT * FROM sticky_window_states').all(),
      } as BackupDocument['data'],
    })
  }

  private getCounts(document: BackupDocument): BackupDataCounts {
    return {
      items: document.data.items.length,
      categories: document.data.categories.length,
      tags: document.data.tags.length,
      reminders: document.data.reminderRules.length,
      stickyWindows: document.data.stickyWindowStates.length,
    }
  }

  private getRecentBackupAt(prefix?: string) {
    if (!existsSync(this.backupDirectory)) return null
    const latestTime = readdirSync(this.backupDirectory)
      .filter((fileName) => fileName.endsWith('.json') && (!prefix || fileName.startsWith(prefix)))
      .map((fileName) => statSync(path.join(this.backupDirectory, fileName)).mtime)
      .sort((left, right) => right.getTime() - left.getTime())[0]
    return latestTime?.toISOString() ?? null
  }

  private rotateAutomaticBackups(retentionCount: number) {
    const retainedFiles = readdirSync(this.backupDirectory)
      .filter(
        (fileName) => fileName.startsWith(AUTOMATIC_BACKUP_PREFIX) && fileName.endsWith('.json'),
      )
      .map((fileName) => ({
        fileName,
        modifiedAt: statSync(path.join(this.backupDirectory, fileName)).mtimeMs,
      }))
      .sort((left, right) => right.modifiedAt - left.modifiedAt)
      .slice(Math.max(1, retentionCount))

    retainedFiles.forEach(({ fileName }) => unlinkSync(path.join(this.backupDirectory, fileName)))
  }

  private restoreCategories(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO categories
        (id, name, color, icon, sort_order, created_at, updated_at)
      VALUES
        (@id, @name, @color, @icon, @sort_order, @created_at, @updated_at)
    `)
    document.data.categories.forEach((row) => insert.run(row))
  }

  private restoreTags(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO tags
        (id, name, normalized_name, color, created_at, updated_at)
      VALUES
        (@id, @name, @normalized_name, @color, @created_at, @updated_at)
    `)
    document.data.tags.forEach((row) => insert.run(row))
  }

  private restoreItems(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO items (
        id, type, title, content, content_format, status, todo_status, priority,
        category_id, is_favorite, due_at, scheduled_start_at, scheduled_end_at,
        completed_at, created_at, updated_at, archived_at, deleted_at, revision
      ) VALUES (
        @id, @type, @title, @content, @content_format, @status, @todo_status,
        @priority, @category_id, @is_favorite, @due_at, @scheduled_start_at,
        @scheduled_end_at, @completed_at, @created_at, @updated_at, @archived_at,
        @deleted_at, @revision
      )
    `)
    document.data.items.forEach((row) => insert.run(row))
  }

  private restoreItemTags(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO item_tags (item_id, tag_id, created_at)
      VALUES (@item_id, @tag_id, @created_at)
    `)
    document.data.itemTags.forEach((row) => insert.run(row))
  }

  private restoreReminderRules(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO reminder_rules (
        id, item_id, kind, timezone, scheduled_at, recurrence_json, status,
        source_text, parse_snapshot, next_trigger_at, created_at, updated_at
      ) VALUES (
        @id, @item_id, @kind, @timezone, @scheduled_at, @recurrence_json,
        @status, @source_text, @parse_snapshot, @next_trigger_at, @created_at,
        @updated_at
      )
    `)
    document.data.reminderRules.forEach((row) => insert.run(row))
  }

  private restoreReminderInstances(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO reminder_instances (
        id, rule_id, item_id, trigger_at, status, fired_at, handled_at,
        snoozed_from_id, notification_key, created_at, updated_at
      ) VALUES (
        @id, @rule_id, @item_id, @trigger_at, @status, @fired_at, @handled_at,
        @snoozed_from_id, @notification_key, @created_at, @updated_at
      )
    `)
    document.data.reminderInstances.forEach((row) => insert.run(row))
  }

  private restoreSettings(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO settings (key, value_json, updated_at)
      VALUES (@key, @value_json, @updated_at)
    `)
    document.data.settings.forEach((row) => insert.run(row))
  }

  private restoreStickyWindowStates(document: BackupDocument) {
    const insert = this.database.prepare(`
      INSERT INTO sticky_window_states (
        id, item_id, x, y, width, height, display_id, always_on_top, opacity,
        theme, is_minimal, is_open, updated_at
      ) VALUES (
        @id, @item_id, @x, @y, @width, @height, @display_id, @always_on_top,
        @opacity, @theme, @is_minimal, @is_open, @updated_at
      )
    `)
    document.data.stickyWindowStates.forEach((row) => insert.run(row))
  }
}

function sanitizeMarkdownFileName(value: string) {
  const sanitized = value
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 80)
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
  if (!sanitized) return '未命名条目'
  return reserved.test(sanitized) ? `_${sanitized}` : sanitized
}
