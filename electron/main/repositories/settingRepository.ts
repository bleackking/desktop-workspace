/**
 * 应用设置数据访问层。
 * 设置值以 JSON 保存，具体类型和默认值由 SettingService 统一管理。
 */
import type Database from 'better-sqlite3'

export class SettingRepository {
  constructor(private readonly database: Database.Database) {}

  get(key: string): unknown {
    const row = this.database.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as
      | { value_json: string }
      | undefined
    if (!row) return undefined

    try {
      return JSON.parse(row.value_json) as unknown
    } catch {
      return undefined
    }
  }

  set(key: string, value: unknown) {
    this.database
      .prepare(`
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
      `)
      .run(key, JSON.stringify(value), new Date().toISOString())
  }
}
