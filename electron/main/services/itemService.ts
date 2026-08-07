/**
 * 条目业务服务。
 * 该层承载条目操作语义，IPC 与窗口管理器不得直接拼接数据访问规则。
 */
import type { Category, CreateCategoryInput, CreateItemInput, CreateTagInput, DeleteCategoryResult, ItemDetail, ItemQuery, ItemSummary, ReorderCategoriesInput, Tag, UpdateCategoryInput, UpdateItemInput } from '@shared/items'
import { ItemRepository } from '../repositories/itemRepository'

export class ItemService {
  constructor(private readonly repository: ItemRepository) {}

  list(query: ItemQuery): ItemSummary[] { return this.repository.list(query) }
  get(id: string): ItemDetail | null { return this.repository.get(id) }
  create(input: CreateItemInput): ItemDetail { return this.repository.create(input) }
  update(id: string, input: UpdateItemInput): ItemDetail { return this.repository.update(id, input) }
  remove(id: string) { this.repository.softDelete(id) }
  restore(id: string): ItemDetail { return this.repository.restore(id) }
  purge(id: string) { this.repository.purge(id) }
  purgeExpiredTrash(retentionDays: number): string[] {
    return this.repository.purgeExpiredTrash(retentionDays)
  }
  listCategories(): Category[] { return this.repository.listCategories() }
  createCategory(input: CreateCategoryInput): Category { return this.repository.createCategory(input) }
  updateCategory(id: string, input: UpdateCategoryInput): Category { return this.repository.updateCategory(id, input) }
  reorderCategories(input: ReorderCategoriesInput): Category[] { return this.repository.reorderCategories(input) }
  removeCategory(id: string): DeleteCategoryResult { return this.repository.removeCategory(id) }
  listTags(): Tag[] { return this.repository.listTags() }
  createTag(input: CreateTagInput): Tag { return this.repository.createTag(input) }
}
