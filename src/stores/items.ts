/**
 * 条目视图状态。
 * 仅缓存当前页面所需数据和编辑草稿，SQLite 始终是持久化事实来源。
 */
import { defineStore } from 'pinia'
import type {
  Category,
  CreateCategoryInput,
  CreateItemInput,
  ItemDetail,
  ItemQuery,
  ItemSummary,
  ReorderCategoriesInput,
  Tag,
  UpdateCategoryInput,
  UpdateItemInput,
} from '@shared/items'

function toSummary(item: ItemDetail): ItemSummary {
  return {
    ...item,
    contentPreview: item.content.replace(/\s+/g, ' ').trim().slice(0, 120),
  }
}

function matchesQuery(item: ItemDetail, query: ItemQuery) {
  if (item.status !== (query.status ?? 'active')) return false
  if (query.type && item.type !== query.type) return false
  if (query.todoStatus && item.todoStatus !== query.todoStatus) return false
  if (query.categoryId !== undefined && item.categoryId !== query.categoryId) return false
  if (query.favoriteOnly && !item.isFavorite) return false
  if (query.tagId && !item.tags.some((tag) => tag.id === query.tagId)) return false
  if (query.search?.trim()) {
    const keyword = query.search.trim().toLocaleLowerCase()
    if (
      !item.title.toLocaleLowerCase().includes(keyword) &&
      !item.content.toLocaleLowerCase().includes(keyword)
    ) {
      return false
    }
  }
  return true
}

export const useItemStore = defineStore('items', {
  state: () => ({
    items: [] as ItemSummary[],
    itemCache: {} as Record<string, ItemDetail>,
    categories: [] as Category[],
    tags: [] as Tag[],
    selectedItemId: '',
    query: {} as ItemQuery,
    isLoading: false,
    errorMessage: '',
  }),
  getters: {
    selectedItem: (state) =>
      state.selectedItemId ? state.itemCache[state.selectedItemId] : undefined,
  },
  actions: {
    async initialize(query: ItemQuery = {}) {
      this.isLoading = true
      try {
        const [categories, tags] = await Promise.all([
          window.desktopWorkspace.organization.listCategories(),
          window.desktopWorkspace.organization.listTags(),
        ])
        this.categories = categories
        this.tags = tags
        await this.load(query)
      } catch {
        this.errorMessage = '无法加载本地条目，请检查数据库状态。'
      } finally {
        this.isLoading = false
      }
    },
    async load(query: ItemQuery = this.query) {
      this.query = query
      this.items = await window.desktopWorkspace.items.list(query)
      if (
        this.selectedItemId &&
        !this.items.some((item) => item.id === this.selectedItemId)
      ) {
        this.selectedItemId = ''
      }
    },
    async select(id: string) {
      const item = await window.desktopWorkspace.items.get(id)
      if (!item) return
      this.itemCache[id] = item
      this.selectedItemId = id
    },
    async ensureCached(id: string) {
      if (this.itemCache[id]) return this.itemCache[id]
      const item = await window.desktopWorkspace.items.get(id)
      if (!item) return undefined
      this.itemCache[id] = item
      return item
    },
    async create(input: CreateItemInput = {}) {
      const item = await window.desktopWorkspace.items.create(input)
      this.itemCache[item.id] = item
      this.items.unshift(toSummary(item))
      this.selectedItemId = item.id
      return item
    },
    applyDraft(id: string, patch: UpdateItemInput) {
      const item = this.itemCache[id]
      if (!item) return
      const nextItem = { ...item, ...patch }
      if (patch.type === 'note') {
        nextItem.todoStatus = null
        nextItem.completedAt = null
      }
      this.itemCache[id] = nextItem
      const index = this.items.findIndex((entry) => entry.id === id)
      if (index < 0) return
      // 草稿导致条目不再匹配当前视图（如归档）时立即移出列表并切换选中，无需等待自动保存。
      if (!matchesQuery(nextItem, this.query)) {
        this.items.splice(index, 1)
        if (this.selectedItemId === id) this.selectFallback(index)
        return
      }
      this.items[index] = toSummary(nextItem)
    },
    replaceSaved(item: ItemDetail) {
      this.itemCache[item.id] = item
      const index = this.items.findIndex((entry) => entry.id === item.id)
      if (!matchesQuery(item, this.query)) {
        if (index >= 0) this.items.splice(index, 1)
        // 条目被归档/移出当前视图时，右侧详情自动切换到相邻条目，避免继续展示已移除内容。
        if (this.selectedItemId === item.id) this.selectFallback(index)
        return
      }
      if (index >= 0) this.items[index] = toSummary(item)
      else this.items.unshift(toSummary(item))
    },
    selectFallback(removedIndex: number) {
      const fallback =
        this.items[Math.max(0, Math.min(removedIndex, this.items.length - 1))]
      this.selectedItemId = ''
      if (fallback) void this.select(fallback.id)
    },
    applyRemoved(id: string) {
      this.items = this.items.filter((item) => item.id !== id)
      delete this.itemCache[id]
      if (this.selectedItemId === id) this.selectedItemId = ''
    },
    resetAfterRestore() {
      this.items = []
      this.itemCache = {}
      this.categories = []
      this.tags = []
      this.selectedItemId = ''
      this.errorMessage = ''
      this.query = {}
    },
    async remove(id: string) {
      await window.desktopWorkspace.items.remove(id)
      this.applyRemoved(id)
    },
    async restore(id: string) {
      const item = await window.desktopWorkspace.items.restore(id)
      this.replaceSaved(item)
      return item
    },
    async purge(id: string) {
      await window.desktopWorkspace.items.purge(id)
      this.applyRemoved(id)
    },
    setCategories(categories: Category[]) { this.categories = categories },
    async refreshCategories() { this.categories = await window.desktopWorkspace.organization.listCategories() },
    async createCategory(input: CreateCategoryInput) {
      const category = await window.desktopWorkspace.organization.createCategory(input)
      await this.refreshCategories()
      return category
    },
    async updateCategory(id: string, input: UpdateCategoryInput) {
      const category = await window.desktopWorkspace.organization.updateCategory(id, input)
      await this.refreshCategories()
      return category
    },
    async reorderCategories(input: ReorderCategoriesInput) {
      this.categories = await window.desktopWorkspace.organization.reorderCategories(input)
    },
    async removeCategory(id: string) {
      const result = await window.desktopWorkspace.organization.removeCategory(id)
      result.affectedItems.forEach((item) => this.replaceSaved(item))
      await this.refreshCategories()
      return result
    },
    async refreshTags() {
      this.tags = await window.desktopWorkspace.organization.listTags()
    },
  },
})
