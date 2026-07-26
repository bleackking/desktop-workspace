/**
 * 桌面便签窗口状态数据访问层。
 * 同一条目使用唯一状态记录，确保应用内最多恢复一个便签实例。
 */
import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import type { StickyWindowState, StickyWindowTheme } from '../../../shared/stickyWindows'

interface StickyWindowRow {
  id: string
  item_id: string
  x: number | null
  y: number | null
  width: number
  height: number
  display_id: string | null
  always_on_top: number
  opacity: number
  theme: StickyWindowTheme
  is_minimal: number
  is_open: number
  updated_at: string
}

export class StickyWindowRepository {
  constructor(private readonly database: Database.Database) {}

  getByItemId(itemId: string): StickyWindowState | null {
    const row = this.database
      .prepare('SELECT * FROM sticky_window_states WHERE item_id = ?')
      .get(itemId) as StickyWindowRow | undefined
    return row ? this.toState(row) : null
  }

  listOpen(): StickyWindowState[] {
    const rows = this.database
      .prepare('SELECT * FROM sticky_window_states WHERE is_open = 1 ORDER BY updated_at ASC')
      .all() as StickyWindowRow[]
    return rows.map((row) => this.toState(row))
  }

  save(state: Omit<StickyWindowState, 'updatedAt'>): StickyWindowState {
    const updatedAt = new Date().toISOString()
    this.database
      .prepare(`
        INSERT INTO sticky_window_states (
          id, item_id, x, y, width, height, display_id, always_on_top, opacity,
          theme, is_minimal, is_open, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          x = excluded.x,
          y = excluded.y,
          width = excluded.width,
          height = excluded.height,
          display_id = excluded.display_id,
          always_on_top = excluded.always_on_top,
          opacity = excluded.opacity,
          theme = excluded.theme,
          is_minimal = excluded.is_minimal,
          is_open = excluded.is_open,
          updated_at = excluded.updated_at
      `)
      .run(
        state.id,
        state.itemId,
        state.x,
        state.y,
        state.width,
        state.height,
        state.displayId,
        state.alwaysOnTop ? 1 : 0,
        state.opacity,
        state.theme,
        state.isMinimal ? 1 : 0,
        state.isOpen ? 1 : 0,
        updatedAt,
      )
    return this.getByItemId(state.itemId) as StickyWindowState
  }

  createDefault(itemId: string): StickyWindowState {
    return this.save({
      id: randomUUID(),
      itemId,
      x: null,
      y: null,
      width: 320,
      height: 260,
      displayId: null,
      alwaysOnTop: true,
      opacity: 1,
      theme: 'yellow',
      isMinimal: false,
      isOpen: false,
    })
  }

  private toState(row: StickyWindowRow): StickyWindowState {
    return {
      id: row.id,
      itemId: row.item_id,
      x: row.x,
      y: row.y,
      width: row.width,
      height: row.height,
      displayId: row.display_id,
      alwaysOnTop: Boolean(row.always_on_top),
      opacity: row.opacity,
      theme: row.theme,
      isMinimal: Boolean(row.is_minimal),
      isOpen: Boolean(row.is_open),
      updatedAt: row.updated_at,
    }
  }
}
