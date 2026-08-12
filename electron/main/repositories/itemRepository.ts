/**
 * 条目数据访问层。
 * 所有写操作在主进程事务中完成，渲染进程无法接触 SQL 或数据库连接。
 */
import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import type {
  Category,
  CreateCategoryInput,
  CreateItemInput,
  DeleteCategoryResult,
  CreateTagInput,
  ItemDetail,
  ItemPriority,
  ItemQuery,
  ItemStatus,
  ItemSummary,
  ItemType,
  ReorderCategoriesInput,
  SearchHighlightSegment,
  Tag,
  TodoStatus,
  UpdateCategoryInput,
  UpdateItemInput,
} from '@shared/items'

interface ItemRow {
  id: string
  type: ItemType
  title: string
  content: string
  content_format: 'markdown'
  status: ItemStatus
  todo_status: TodoStatus
  priority: ItemPriority
  category_id: string | null
  is_favorite: number
  due_at: string | null
  scheduled_start_at: string | null
  scheduled_end_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  archived_at: string | null
  deleted_at: string | null
  revision: number
}

interface SearchItemRow extends ItemRow {
  highlighted_title?: string
  highlighted_content?: string
  search_rank?: number
}

const HIGHLIGHT_START = '\uE000'
const HIGHLIGHT_END = '\uE001'

export class ItemRepository {
  constructor(private readonly database: Database.Database) {}

  list(query: ItemQuery = {}): ItemSummary[] {
    const clauses: string[] = []
    const parameters: (string | number)[] = []
    const searchKeyword = query.search?.trim() ?? ''
    const useFullTextSearch = supportsTrigramQuery(searchKeyword)
    const isTrashQuery = query.status === 'deleted'

    if (isTrashQuery) {
      clauses.push("i.status = 'deleted'")
    } else if (query.status) {
      clauses.push("i.status <> 'deleted'")
      clauses.push('i.status = ?')
      parameters.push(query.status)
    } else {
      clauses.push("i.status = 'active'")
    }
    if (query.type) {
      clauses.push('i.type = ?')
      parameters.push(query.type)
    }
    if (query.todoStatus) {
      clauses.push('i.todo_status = ?')
      parameters.push(query.todoStatus)
    }
    if (query.categoryId === null) clauses.push('i.category_id IS NULL')
    if (typeof query.categoryId === 'string') {
      clauses.push('i.category_id = ?')
      parameters.push(query.categoryId)
    }
    if (query.favoriteOnly) clauses.push('i.is_favorite = 1')
    if (query.tagId) {
      clauses.push(
        'EXISTS (SELECT 1 FROM item_tags filter_item_tag WHERE filter_item_tag.item_id = i.id AND filter_item_tag.tag_id = ?)',
      )
      parameters.push(query.tagId)
    }
    if (searchKeyword && !useFullTextSearch) {
      clauses.push('(LOWER(i.title) LIKE LOWER(?) OR LOWER(i.content) LIKE LOWER(?))')
      const keyword = `%${searchKeyword}%`
      parameters.push(keyword, keyword)
    }

    const limit = Math.min(Math.max(query.limit ?? 100, 1), 500)
    const fullTextProjection = useFullTextSearch
      ? `,
          highlight(items_fts, 0, '${HIGHLIGHT_START}', '${HIGHLIGHT_END}') AS highlighted_title,
          snippet(items_fts, 1, '${HIGHLIGHT_START}', '${HIGHLIGHT_END}', '?', 32) AS highlighted_content,
          bm25(items_fts, 8.0, 1.0) AS search_rank`
      : ''
    const fullTextJoin = useFullTextSearch
      ? 'INNER JOIN items_fts ON items_fts.rowid = i.rowid'
      : ''
    if (useFullTextSearch) {
      clauses.push('items_fts MATCH ?')
      parameters.push(createFtsQuery(searchKeyword))
    }

    const orderBy = useFullTextSearch
      ? 'search_rank ASC, i.updated_at DESC'
      : isTrashQuery
        ? 'i.deleted_at DESC'
        : 'i.updated_at DESC'

    const rows = this.database
      .prepare(
        `
      SELECT i.* ${fullTextProjection} FROM items i
      ${fullTextJoin}
      WHERE ${clauses.join(' AND ')}
      ORDER BY ${orderBy}
      LIMIT ?
    `,
      )
      .all(...parameters, limit) as SearchItemRow[]

    return rows.map((row) => this.toSummary(row, searchKeyword))
  }

  get(id: string): ItemDetail | null {
    const row = this.database.prepare('SELECT * FROM items WHERE id = ?').get(id) as
      ItemRow | undefined
    return row ? this.toDetail(row) : null
  }

  create(input: CreateItemInput): ItemDetail {
    const now = new Date().toISOString()
    const id = randomUUID()
    const type = input.type ?? 'note'
    const todoStatus: TodoStatus = type === 'todo' ? 'pending' : null
    assertScheduleRange(input.scheduledStartAt ?? null, input.scheduledEndAt ?? null)

    const createItem = this.database.transaction(() => {
      this.database
        .prepare(
          `
        INSERT INTO items (
          id, type, title, content, content_format, status, todo_status, priority,
          category_id, is_favorite, due_at, scheduled_start_at, scheduled_end_at,
          completed_at, created_at, updated_at, revision
        ) VALUES (?, ?, ?, ?, 'markdown', 'active', ?, 'none', ?, 0, ?, ?, ?, NULL, ?, ?, 1)
      `,
        )
        .run(
          id,
          type,
          input.title ?? '',
          input.content ?? '',
          todoStatus,
          input.categoryId ?? null,
          input.dueAt ?? null,
          input.scheduledStartAt ?? null,
          input.scheduledEndAt ?? null,
          now,
          now,
        )
      this.replaceTags(id, input.tagIds ?? [], now)
    })
    createItem()

    return this.requireItem(id)
  }

  update(id: string, input: UpdateItemInput): ItemDetail {
    const current = this.requireItem(id)
    if (input.expectedRevision !== undefined && input.expectedRevision !== current.revision) {
      throw new Error('条目已被其他窗口更新，请刷新后重试。')
    }

    const now = new Date().toISOString()
    const nextType = input.type ?? current.type
    const nextTodoStatus = this.resolveTodoStatus(current, nextType, input.todoStatus)
    const nextCompletedAt = nextTodoStatus === 'completed' ? (current.completedAt ?? now) : null
    const nextStatus = input.status ?? current.status
    const nextArchivedAt = nextStatus === 'archived' ? (current.archivedAt ?? now) : null
    const nextPriority = input.priority ?? current.priority
    const nextFavorite = input.isFavorite ?? current.isFavorite
    const nextCategoryId = input.categoryId === undefined ? current.categoryId : input.categoryId
    const nextDueAt = input.dueAt === undefined ? current.dueAt : input.dueAt
    const nextScheduledStartAt =
      input.scheduledStartAt === undefined ? current.scheduledStartAt : input.scheduledStartAt
    const nextScheduledEndAt =
      input.scheduledEndAt === undefined ? current.scheduledEndAt : input.scheduledEndAt
    assertScheduleRange(nextScheduledStartAt, nextScheduledEndAt)

    const updateItem = this.database.transaction(() => {
      this.database
        .prepare(
          `
        UPDATE items
        SET type = ?, title = ?, content = ?, status = ?, todo_status = ?, priority = ?,
            category_id = ?, is_favorite = ?, due_at = ?, scheduled_start_at = ?,
            scheduled_end_at = ?, completed_at = ?, archived_at = ?, updated_at = ?,
            revision = revision + 1
        WHERE id = ?
      `,
        )
        .run(
          nextType,
          input.title ?? current.title,
          input.content ?? current.content,
          nextStatus,
          nextTodoStatus,
          nextPriority,
          nextCategoryId,
          nextFavorite ? 1 : 0,
          nextDueAt,
          nextScheduledStartAt,
          nextScheduledEndAt,
          nextCompletedAt,
          nextStatus === 'active' ? null : nextArchivedAt,
          now,
          id,
        )
      if (input.tagIds) this.replaceTags(id, input.tagIds, now)
    })
    updateItem()

    return this.requireItem(id)
  }

  softDelete(id: string) {
    const current = this.requireItem(id)
    if (current.status === 'deleted') throw new Error('条目已在回收站中。')
    const now = new Date().toISOString()
    this.database
      .prepare(
        `
      UPDATE items SET status = 'deleted', deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?
    `,
      )
      .run(now, now, id)
  }

  restore(id: string): ItemDetail {
    const current = this.requireItem(id)
    if (current.status !== 'deleted') throw new Error('仅可从回收站恢复条目。')
    const now = new Date().toISOString()
    this.database
      .prepare(
        `
      UPDATE items SET status = 'active', deleted_at = NULL, archived_at = NULL, updated_at = ?, revision = revision + 1 WHERE id = ?
    `,
      )
      .run(now, id)
    return this.requireItem(id)
  }

  /** 彻底删除回收站中的条目；非 deleted 状态会拒绝，避免误删活跃数据。 */
  purge(id: string) {
    const item = this.requireItem(id)
    if (item.status !== 'deleted') throw new Error('仅可彻底删除回收站中的条目。')
    this.database.prepare('DELETE FROM items WHERE id = ?').run(id)
  }

  /**
   * 永久删除超过保留期的回收站条目。
   * 按进入回收站时间升序处理，保证先删的先彻底清除。
   */
  purgeExpiredTrash(retentionDays: number): string[] {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - retentionDays)
    const cutoffIso = cutoff.toISOString()
    const expiredRows = this.database
      .prepare(
        `
      SELECT id FROM items
      WHERE status = 'deleted'
        AND deleted_at IS NOT NULL
        AND deleted_at <= ?
      ORDER BY deleted_at ASC, id ASC
    `,
      )
      .all(cutoffIso) as Array<{ id: string }>

    if (!expiredRows.length) return []

    const deleteStatement = this.database.prepare('DELETE FROM items WHERE id = ?')
    const purgeAll = this.database.transaction(() => {
      expiredRows.forEach((row) => deleteStatement.run(row.id))
    })
    purgeAll()
    return expiredRows.map((row) => row.id)
  }

  listCategories(): Category[] {
    return this.database
      .prepare(
        `SELECT c.id, c.name, c.color, c.icon, c.sort_order, c.created_at, c.updated_at, COUNT(i.id) AS item_count FROM categories c LEFT JOIN items i ON i.category_id = c.id AND i.status = 'active' GROUP BY c.id ORDER BY c.sort_order ASC, c.name ASC`,
      )
      .all()
      .map((row) => {
        const value = row as {
          id: string
          name: string
          color: string
          icon: Category['icon']
          sort_order: number
          item_count: number
          created_at: string
          updated_at: string
        }
        return {
          id: value.id,
          name: value.name,
          color: value.color,
          icon: value.icon,
          itemCount: value.item_count,
          sortOrder: value.sort_order,
          createdAt: value.created_at,
          updatedAt: value.updated_at,
        }
      })
  }

  createCategory(input: CreateCategoryInput): Category {
    const now = new Date().toISOString()
    const id = randomUUID()
    const maximumOrder = this.database
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS value FROM categories')
      .get() as { value: number }
    this.database
      .prepare(
        `
      INSERT INTO categories (id, name, color, icon, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(id, input.name.trim(), input.color, input.icon, maximumOrder.value + 1, now, now)
    return this.listCategories().find((category) => category.id === id) as Category
  }

  updateCategory(id: string, input: UpdateCategoryInput): Category {
    const name = input.name.trim()
    this.requireCategory(id)
    this.assertCategoryNameAvailable(name, id)
    const now = new Date().toISOString()
    this.database
      .prepare('UPDATE categories SET name = ?, color = ?, icon = ?, updated_at = ? WHERE id = ?')
      .run(name, input.color, input.icon, now, id)
    return this.requireCategory(id)
  }

  reorderCategories(input: ReorderCategoriesInput): Category[] {
    const currentIds = this.listCategories().map((category) => category.id)
    if (
      currentIds.length !== input.categoryIds.length ||
      new Set(input.categoryIds).size !== currentIds.length
    ) {
      throw new Error('分类排序数据已变更，请刷新后重试。')
    }
    const now = new Date().toISOString()
    const reorder = this.database.transaction(() => {
      const update = this.database.prepare(
        'UPDATE categories SET sort_order = ?, updated_at = ? WHERE id = ?',
      )
      input.categoryIds.forEach((categoryId, index) => update.run(index + 1, now, categoryId))
    })
    reorder()
    return this.listCategories()
  }

  removeCategory(id: string): DeleteCategoryResult {
    this.requireCategory(id)
    const now = new Date().toISOString()
    const remove = this.database.transaction(() => {
      const affectedItems = this.database
        .prepare('SELECT * FROM items WHERE category_id = ?')
        .all(id) as ItemRow[]
      this.database
        .prepare(
          'UPDATE items SET category_id = NULL, updated_at = ?, revision = revision + 1 WHERE category_id = ?',
        )
        .run(now, id)
      this.database.prepare('DELETE FROM categories WHERE id = ?').run(id)
      return affectedItems.map((item) => this.requireItem(item.id))
    })
    return { categoryId: id, affectedItems: remove() }
  }
  listTags(): Tag[] {
    return this.database
      .prepare(
        'SELECT id, name, color, created_at, updated_at FROM tags ORDER BY name COLLATE NOCASE ASC',
      )
      .all()
      .map((row) => {
        const value = row as {
          id: string
          name: string
          color: string | null
          created_at: string
          updated_at: string
        }
        return {
          id: value.id,
          name: value.name,
          color: value.color,
          createdAt: value.created_at,
          updatedAt: value.updated_at,
        }
      })
  }

  createTag(input: CreateTagInput): Tag {
    const now = new Date().toISOString()
    const name = input.name.trim()
    const id = randomUUID()
    this.database
      .prepare(
        `
      INSERT INTO tags (id, name, normalized_name, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    `,
      )
      .run(id, name, name.toLocaleLowerCase(), input.color ?? null, now, now)
    return this.listTags().find((tag) => tag.id === id) as Tag
  }

  private requireItem(id: string) {
    const item = this.get(id)
    if (!item) throw new Error('条目不存在或已被删除。')
    return item
  }

  private replaceTags(itemId: string, tagIds: string[], now: string) {
    const uniqueTagIds = [...new Set(tagIds)]
    if (uniqueTagIds.length) {
      const placeholders = uniqueTagIds.map(() => '?').join(', ')
      const count = this.database
        .prepare(`SELECT COUNT(*) AS count FROM tags WHERE id IN (${placeholders})`)
        .get(...uniqueTagIds) as { count: number }
      if (count.count !== uniqueTagIds.length) throw new Error('关联标签不存在。')
    }
    this.database.prepare('DELETE FROM item_tags WHERE item_id = ?').run(itemId)
    const insertTag = this.database.prepare(
      'INSERT INTO item_tags (item_id, tag_id, created_at) VALUES (?, ?, ?)',
    )
    uniqueTagIds.forEach((tagId) => insertTag.run(itemId, tagId, now))
  }

  private resolveTodoStatus(
    current: ItemDetail,
    nextType: ItemType,
    requestedStatus: TodoStatus | undefined,
  ): TodoStatus {
    if (nextType === 'note') return null
    if (requestedStatus !== undefined) return requestedStatus
    return current.type === 'todo' ? (current.todoStatus ?? 'pending') : 'pending'
  }

  private toDetail(row: ItemRow): ItemDetail {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      content: row.content,
      contentFormat: row.content_format,
      status: row.status,
      todoStatus: row.todo_status,
      priority: row.priority,
      categoryId: row.category_id,
      isFavorite: Boolean(row.is_favorite),
      dueAt: row.due_at,
      scheduledStartAt: row.scheduled_start_at,
      scheduledEndAt: row.scheduled_end_at,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      archivedAt: row.archived_at,
      deletedAt: row.deleted_at,
      revision: row.revision,
      tags: this.getItemTags(row.id),
    }
  }

  private toSummary(row: SearchItemRow, searchKeyword = ''): ItemSummary {
    const detail = this.toDetail(row)
    const highlightedContent = row.highlighted_content?.replace(/\s+/g, ' ').trim()
    const contentPreview = highlightedContent
      ? stripHighlightMarkers(highlightedContent)
      : detail.content.replace(/\s+/g, ' ').trim().slice(0, 120)
    const summary: ItemSummary = { ...detail, contentPreview }
    if (searchKeyword) {
      summary.searchHighlight = {
        title: row.highlighted_title
          ? parseHighlightSegments(row.highlighted_title)
          : createHighlightSegments(detail.title, searchKeyword),
        contentPreview: highlightedContent
          ? parseHighlightSegments(highlightedContent)
          : createHighlightSegments(contentPreview, searchKeyword),
      }
    }
    return summary
  }

  private requireCategory(id: string): Category {
    const category = this.listCategories().find((item) => item.id === id)
    if (!category) throw new Error('分类不存在或已被删除。')
    return category
  }

  private assertCategoryNameAvailable(name: string, excludedId?: string) {
    const duplicate = this.database
      .prepare('SELECT id FROM categories WHERE name = ?')
      .get(name) as { id: string } | undefined
    if (duplicate && duplicate.id !== excludedId)
      throw new Error('分类名称已存在，请使用其他名称。')
  }
  private getItemTags(itemId: string): Tag[] {
    return this.database
      .prepare(
        `
      SELECT t.id, t.name, t.color, t.created_at, t.updated_at FROM tags t
      INNER JOIN item_tags item_tag ON item_tag.tag_id = t.id WHERE item_tag.item_id = ? ORDER BY t.name COLLATE NOCASE
    `,
      )
      .all(itemId)
      .map((row) => {
        const value = row as {
          id: string
          name: string
          color: string | null
          created_at: string
          updated_at: string
        }
        return {
          id: value.id,
          name: value.name,
          color: value.color,
          createdAt: value.created_at,
          updatedAt: value.updated_at,
        }
      })
  }
}

function supportsTrigramQuery(keyword: string) {
  if (!keyword) return false
  return keyword
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => [...term].length >= 3)
}

/** 排期必须成对存在且结束晚于开始，跨天范围由日历按自然日分段展示。 */
function assertScheduleRange(startAt: string | null, endAt: string | null) {
  if (Boolean(startAt) !== Boolean(endAt)) throw new Error('日历排期需要同时设置开始和结束时间。')
  if (!startAt || !endAt) return
  const start = new Date(startAt)
  const end = new Date(endAt)
  if (end.getTime() <= start.getTime()) {
    throw new Error('日历排期的结束时间必须晚于开始时间。')
  }
}

function createFtsQuery(keyword: string) {
  return keyword
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `"${term.replace(/"/g, '""')}"`)
    .join(' AND ')
}

function stripHighlightMarkers(value: string) {
  return value.replaceAll(HIGHLIGHT_START, '').replaceAll(HIGHLIGHT_END, '')
}

function parseHighlightSegments(value: string): SearchHighlightSegment[] {
  const segments: SearchHighlightSegment[] = []
  let highlighted = false
  let cursor = 0

  for (let index = 0; index < value.length; index += 1) {
    const marker = value[index]
    if (marker !== HIGHLIGHT_START && marker !== HIGHLIGHT_END) continue
    if (index > cursor) segments.push({ text: value.slice(cursor, index), highlighted })
    highlighted = marker === HIGHLIGHT_START
    cursor = index + 1
  }
  if (cursor < value.length) segments.push({ text: value.slice(cursor), highlighted })
  return segments
}

function createHighlightSegments(value: string, keyword: string): SearchHighlightSegment[] {
  if (!value || !keyword) return value ? [{ text: value, highlighted: false }] : []
  const normalizedValue = value.toLocaleLowerCase()
  const normalizedKeyword = keyword.toLocaleLowerCase()
  const segments: SearchHighlightSegment[] = []
  let cursor = 0
  let matchIndex = normalizedValue.indexOf(normalizedKeyword)

  while (matchIndex >= 0) {
    if (matchIndex > cursor)
      segments.push({ text: value.slice(cursor, matchIndex), highlighted: false })
    segments.push({ text: value.slice(matchIndex, matchIndex + keyword.length), highlighted: true })
    cursor = matchIndex + keyword.length
    matchIndex = normalizedValue.indexOf(normalizedKeyword, cursor)
  }
  if (cursor < value.length) segments.push({ text: value.slice(cursor), highlighted: false })
  return segments.length ? segments : [{ text: value, highlighted: false }]
}
