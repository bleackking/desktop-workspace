/**
 * 条目视图状态。
 * 仅缓存当前页面所需数据和编辑草稿，SQLite 始终是持久化事实来源。
 */
import { defineStore } from 'pinia'
import type { Category, CreateItemInput, ItemDetail, ItemQuery, ItemSummary, Tag, UpdateItemInput } from '../../shared/items'

function toSummary(item: ItemDetail): ItemSummary {
  return { ...item, contentPreview: item.content.replace(/\s+/g, ' ').trim().slice(0, 120) }
}

export const useItemStore = defineStore('items', {
  state: () => ({
    items: [] as ItemSummary[],
    itemCache: {} as Record<string, ItemDetail>,
    categories: [] as Category[],
    tags: [] as Tag[],
    selectedItemId: '' as string,
    query: {} as ItemQuery,
    isLoading: false,
    errorMessage: '',
  }),
  getters: {
    selectedItem: (state) => state.selectedItemId ? state.itemCache[state.selectedItemId] : undefined,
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
      if (this.selectedItemId && !this.items.some((item) => item.id === this.selectedItemId)) this.selectedItemId = ''
    },
    async select(id: string) {
      const item = await window.desktopWorkspace.items.get(id)
      if (!item) return
      this.itemCache[id] = item
      this.selectedItemId = id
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
      if (index >= 0) this.items[index] = toSummary(nextItem)
    },
    replaceSaved(item: ItemDetail) {
      this.itemCache[item.id] = item
      const index = this.items.findIndex((entry) => entry.id === item.id)
      if (index >= 0) this.items[index] = toSummary(item)
      else this.items.unshift(toSummary(item))
    },
    async remove(id: string) {
      await window.desktopWorkspace.items.remove(id)
      this.items = this.items.filter((item) => item.id !== id)
      delete this.itemCache[id]
      if (this.selectedItemId === id) this.selectedItemId = ''
    },
    async refreshTags() {
      this.tags = await window.desktopWorkspace.organization.listTags()
    },
  },
})
