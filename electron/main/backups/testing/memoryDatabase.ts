/**
 * 备份服务测试使用的最小内存数据库替身。
 * 仅实现备份查询、批量插入、清表与事务回滚，避免单测加载 Electron ABI 的原生模块。
 */
import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'

type TableName =
  | 'categories'
  | 'tags'
  | 'items'
  | 'item_tags'
  | 'reminder_rules'
  | 'reminder_instances'
  | 'settings'
  | 'sticky_window_states'

type Row = Record<string, unknown>
type Tables = Record<TableName, Row[]>

function createEmptyTables(): Tables {
  return {
    categories: [],
    tags: [],
    items: [],
    item_tags: [],
    reminder_rules: [],
    reminder_instances: [],
    settings: [],
    sticky_window_states: [],
  }
}

export class MemoryDatabase {
  tables = createEmptyTables()

  asConnection(): Database.Database {
    return this as unknown as Database.Database
  }

  prepare(sql: string) {
    const normalizedSql = sql.replace(/\s+/g, ' ').trim()
    const selectMatch = normalizedSql.match(/^SELECT \* FROM ([a-z_]+)$/i)
    if (selectMatch) {
      const tableName = this.requireTableName(selectMatch[1])
      return {
        all: () => structuredClone(this.tables[tableName]),
      }
    }

    const insertMatch = normalizedSql.match(/^INSERT INTO ([a-z_]+)/i)
    if (insertMatch) {
      const tableName = this.requireTableName(insertMatch[1])
      return {
        run: (row: Row) => {
          this.tables[tableName].push(structuredClone(row))
          return { changes: 1 }
        },
      }
    }

    throw new Error(`测试数据库不支持该语句：${normalizedSql}`)
  }

  exec(sql: string) {
    const deleteMatches = sql.matchAll(/DELETE FROM ([a-z_]+)/gi)
    for (const match of deleteMatches) {
      this.tables[this.requireTableName(match[1])] = []
    }
  }

  transaction<T>(operation: () => T) {
    return () => {
      const snapshot = structuredClone(this.tables)
      try {
        return operation()
      } catch (error) {
        this.tables = snapshot
        throw error
      }
    }
  }

  insertItem(title: string) {
    const id = randomUUID()
    const now = new Date().toISOString()
    this.tables.items.push({
      id,
      type: 'note',
      title,
      content: '',
      content_format: 'markdown',
      status: 'active',
      todo_status: null,
      priority: 'none',
      category_id: null,
      is_favorite: 0,
      due_at: null,
      scheduled_start_at: null,
      scheduled_end_at: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
      archived_at: null,
      deleted_at: null,
      revision: 1,
    })
    return id
  }

  getItemTitle(itemId: string) {
    return String(this.requireItem(itemId).title)
  }

  setItemTitle(itemId: string, title: string) {
    this.requireItem(itemId).title = title
  }

  private requireItem(itemId: string) {
    const item = this.tables.items.find((row) => row.id === itemId)
    if (!item) throw new Error('测试条目不存在')
    return item
  }

  private requireTableName(value: string): TableName {
    if (value in this.tables) return value as TableName
    throw new Error(`测试数据表不存在：${value}`)
  }
}
