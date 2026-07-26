/**
 * Item、Category 与 Tag 的共享业务模型。
 * 所有时间字段使用 UTC ISO 8601 字符串，数据库是唯一持久化事实来源。
 */
export type ItemType = 'note' | 'todo'
export type ItemStatus = 'active' | 'archived' | 'deleted'
export type TodoStatus = 'pending' | 'completed' | null
export type ItemPriority = 'none' | 'low' | 'medium' | 'high'

export interface Category {
  id: string
  name: string
  color: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface Tag {
  id: string
  name: string
  color: string | null
  createdAt: string
  updatedAt: string
}

export interface ItemDetail {
  id: string
  type: ItemType
  title: string
  content: string
  contentFormat: 'markdown'
  status: ItemStatus
  todoStatus: TodoStatus
  priority: ItemPriority
  categoryId: string | null
  isFavorite: boolean
  dueAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  archivedAt: string | null
  deletedAt: string | null
  revision: number
  tags: Tag[]
}

export interface ItemSummary extends Omit<ItemDetail, 'content'> {
  contentPreview: string
  searchHighlight?: {
    title: SearchHighlightSegment[]
    contentPreview: SearchHighlightSegment[]
  }
}

export interface SearchHighlightSegment {
  text: string
  highlighted: boolean
}

export interface ItemQuery {
  status?: Exclude<ItemStatus, 'deleted'>
  type?: ItemType
  todoStatus?: Exclude<TodoStatus, null>
  categoryId?: string | null
  tagId?: string
  favoriteOnly?: boolean
  search?: string
  limit?: number
}

export interface CreateItemInput {
  type?: ItemType
  title?: string
  content?: string
  categoryId?: string | null
  tagIds?: string[]
  dueAt?: string | null
}

export interface UpdateItemInput {
  title?: string
  content?: string
  type?: ItemType
  categoryId?: string | null
  tagIds?: string[]
  priority?: ItemPriority
  isFavorite?: boolean
  dueAt?: string | null
  todoStatus?: TodoStatus
  status?: Exclude<ItemStatus, 'deleted'>
  expectedRevision?: number
}

export interface CreateCategoryInput {
  name: string
  color: string
}

export interface CreateTagInput {
  name: string
  color?: string | null
}
