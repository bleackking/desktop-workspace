/**
 * Item、Category 与 Tag 的共享业务模型。
 * 所有时间字段使用 UTC ISO 8601 字符串，数据库是唯一持久化事实来源。
 */
export type ItemType = 'note' | 'todo'
export type ItemStatus = 'active' | 'archived' | 'deleted'
export type TodoStatus = 'pending' | 'completed' | null
export type ItemPriority = 'none' | 'low' | 'medium' | 'high'
export const categoryIconNames = ['briefcase', 'book', 'coffee', 'folder', 'bulb', 'star', 'flag'] as const
export type CategoryIconName = (typeof categoryIconNames)[number]

export interface Category {
  id: string
  name: string
  color: string
  icon: CategoryIconName
  itemCount: number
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
  scheduledStartAt: string | null
  scheduledEndAt: string | null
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
  /** 含 deleted 时用于回收站列表；默认查询不会返回已删除条目。 */
  status?: ItemStatus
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
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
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
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
  todoStatus?: TodoStatus
  status?: Exclude<ItemStatus, 'deleted'>
  expectedRevision?: number
}

export interface CreateCategoryInput {
  name: string
  color: string
  icon: CategoryIconName
}

export interface UpdateCategoryInput {
  name: string
  color: string
  icon: CategoryIconName
}

export interface ReorderCategoriesInput {
  categoryIds: string[]
}

export interface DeleteCategoryResult {
  categoryId: string
  affectedItems: ItemDetail[]
}

export interface CreateTagInput {
  name: string
  color?: string | null
}
