<template>
  <main class="list-pane">
    <header class="list-header">
      <h1>{{ title }}</h1>
      <p v-if="isTrashView" class="list-subtitle">回收站条目保留 7 天，到期后自动彻底删除</p>
    </header>

    <div class="search-toolbar">
      <Input
        v-model:value="searchValue"
        ref="searchInputRef"
        allow-clear
        :placeholder="isTrashView ? '搜索回收站' : '搜索笔记或待办'"
        class="search-input"
      >
        <template #prefix>
          <SearchOutlined class="search-prefix-icon" />
        </template>
      </Input>
      <Button
        class="toolbar-icon-button"
        type="text"
        :auto-insert-space="false"
        aria-label="筛选"
        title="筛选"
        @click="focusTypeFilters"
      >
        <FilterOutlined />
      </Button>
      <Button
        class="toolbar-icon-button"
        type="text"
        :auto-insert-space="false"
        aria-label="列表视图"
        title="列表视图"
      >
        <UnorderedListOutlined />
      </Button>
    </div>

    <div
      ref="typeFilterRef"
      class="type-filters"
      role="tablist"
      aria-label="条目类型筛选"
    >
      <div
        class="type-filter-indicator"
        :class="{ visible: typeFilterIndicatorVisible, instant: typeFilterIndicatorInstant }"
        :style="typeFilterIndicatorStyle"
        aria-hidden="true"
      />
      <button
        v-for="option in typeFilterOptions"
        :key="option.value"
        type="button"
        class="type-filter-chip"
        :class="{ active: typeFilter === option.value }"
        role="tab"
        :aria-selected="typeFilter === option.value"
        @click="setTypeFilter(option.value)"
      >
        <span class="type-filter-label">{{ option.label }}</span>
      </button>
    </div>

    <div class="list-meta">
      <span>{{ resultCount }}</span>
      <button
        class="sort-button"
        type="button"
        :aria-label="sortOrder === 'desc' ? '按时间降序' : '按时间升序'"
        @click="toggleSortOrder"
      >
        <span>按时间</span>
        <CaretDownOutlined v-if="sortOrder === 'desc'" class="sort-icon" />
        <CaretUpOutlined v-else class="sort-icon" />
      </button>
    </div>

    <section v-if="isTodayView && reminders.length" class="reminder-agenda">
      <p class="agenda-title">今日提醒</p>
      <div v-for="reminder in reminders" :key="reminder.id" class="agenda-row">
        <Button
          class="agenda-item"
          type="text"
          :auto-insert-space="false"
          @click="emit('select', reminder.itemId)"
        >
          <span :class="['agenda-status', reminder.status]">{{
            reminder.status === 'missed'
              ? '错过'
              : reminder.status === 'fired'
                ? '待处理'
                : new Date(reminder.triggerAt).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
          }}</span>
          <span class="agenda-copy">
            <span>{{ reminder.title }}</span>
            <small v-if="reminder.recurring">重复</small>
          </span>
        </Button>
        <span v-if="reminder.status === 'fired'" class="agenda-actions">
          <Button size="small" type="link" @click="emit('completeReminder', reminder.id)"
            >完成</Button
          >
          <Button size="small" type="link" @click="emit('snoozeReminder', reminder.id)"
            >稍后</Button
          >
          <Button size="small" type="link" danger @click="emit('dismissReminder', reminder.id)"
            >忽略</Button
          >
        </span>
      </div>
    </section>

    <div v-if="isLoading" class="loading-state">正在加载本地条目…</div>
    <div v-else-if="!sortedItems.length" class="empty-state">
      <img class="empty-state-image" :src="emptyListIllustration" alt="" />
      <p class="empty-state-description">
        {{ isTrashView ? '回收站是空的。' : '记下一件事，开始你的工作台。' }}
      </p>
    </div>
    <div v-else v-subtle-scrollbar class="item-list dw-scrollable">
      <Button
        v-for="item in sortedItems"
        :key="item.id"
        class="item-row"
        :class="{ selected: item.id === selectedItemId }"
        type="text"
        block
        :auto-insert-space="false"
        @click="emit('select', item.id)"
      >
        <span
          v-if="item.type === 'todo' && !isTrashView"
          class="todo-checkbox"
          :class="{ done: item.todoStatus === 'completed' }"
          @click.stop="emit('complete', item)"
        >
          {{ item.todoStatus === 'completed' ? '✓' : '' }}
        </span>
        <span v-else class="note-icon" :class="{ selected: item.id === selectedItemId }">
          <FileTextOutlined />
        </span>

        <span class="item-body">
          <span class="item-top">
            <span class="item-title-row">
              <span class="item-title">
                <template v-if="item.searchHighlight?.title.length">
                  <template v-for="(segment, index) in item.searchHighlight.title" :key="index">
                    <mark v-if="segment.highlighted">{{ segment.text }}</mark>
                    <template v-else>{{ segment.text }}</template>
                  </template>
                </template>
                <template v-else>{{ item.title || item.contentPreview || '无标题' }}</template>
              </span>
              <span class="type-badge" :class="item.type">
                {{ item.type === 'todo' ? '待办' : '笔记' }}
              </span>
            </span>
            <span class="updated-date">{{
              formatListDate(isTrashView ? (item.deletedAt ?? item.updatedAt) : item.updatedAt)
            }}</span>
          </span>

          <span v-if="item.contentPreview" class="item-preview">
            <template v-if="item.searchHighlight?.contentPreview.length">
              <template
                v-for="(segment, index) in item.searchHighlight.contentPreview"
                :key="index"
              >
                <mark v-if="segment.highlighted">{{ segment.text }}</mark>
                <template v-else>{{ segment.text }}</template>
              </template>
            </template>
            <template v-else>{{ item.contentPreview }}</template>
          </span>

          <span class="item-footer">
            <span class="item-meta">
              <template v-if="isTrashView">{{ formatTrashMeta(item) }}</template>
              <template v-else-if="resolveCategory(item)">
                <i
                  class="category-dot"
                  :style="{ background: resolveCategory(item)?.color }"
                  aria-hidden="true"
                />
                <span>{{ resolveCategory(item)?.name }}</span>
              </template>
            </span>
            <span class="row-actions">
              <span v-if="item.isFavorite && !isTrashView" class="favorite" aria-label="已收藏">
                <StarFilled />
              </span>
              <span v-if="resolveReminderLabel(item)" class="reminder-meta">
                <BellOutlined />
                <span>{{ resolveReminderLabel(item) }}</span>
              </span>
            </span>
          </span>
        </span>
      </Button>
    </div>
  </main>
</template>

<script setup lang="ts">
/** 条目列表面板：按设计稿展示搜索、类型筛选、排序与卡片式条目。 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BellOutlined,
  CaretDownOutlined,
  CaretUpOutlined,
  FileTextOutlined,
  FilterOutlined,
  SearchOutlined,
  StarFilled,
  UnorderedListOutlined,
} from '@antdv-next/icons'
import { Button, Input } from 'antdv-next'
import type { Category, ItemSummary } from '@shared/items'
import type { ReminderAgendaEntry } from '@shared/reminders'
import emptyListIllustration from '@/assets/images/empty_01.svg'
import type { WorkspaceView } from './WorkspaceSidebar.vue'

export type ListTypeFilter = 'all' | 'note' | 'todo' | 'completed'
export type ListSortOrder = 'desc' | 'asc'

const TRASH_RETENTION_DAYS = 7

const props = defineProps<{
  items: ItemSummary[]
  reminders: ReminderAgendaEntry[]
  categories: Category[]
  selectedItemId: string
  isLoading: boolean
  title: string
  activeView: WorkspaceView
  typeFilter: ListTypeFilter
  isTrashView?: boolean
}>()

const emit = defineEmits<{
  select: [itemId: string]
  complete: [item: ItemSummary]
  search: [keyword: string]
  changeTypeFilter: [filter: ListTypeFilter]
  completeReminder: [instanceId: string]
  dismissReminder: [instanceId: string]
  snoozeReminder: [instanceId: string]
}>()

const searchInputRef = ref<{ focus: () => void }>()
const typeFilterRef = ref<HTMLElement>()
const searchValue = ref('')
const sortOrder = ref<ListSortOrder>('desc')
const typeFilterIndicatorOffset = ref(0)
const typeFilterIndicatorWidth = ref(0)
const typeFilterIndicatorHeight = ref(26)
const typeFilterIndicatorTop = ref(6)
const typeFilterIndicatorVisible = ref(false)
const typeFilterIndicatorInstant = ref(false)
const isTrashView = computed(() => Boolean(props.isTrashView))
const isTodayView = computed(() => props.activeView === 'today')

const typeFilterOptions: Array<{ label: string; value: ListTypeFilter }> = [
  { label: '全部', value: 'all' },
  { label: '笔记', value: 'note' },
  { label: '待办', value: 'todo' },
  { label: '已完成', value: 'completed' },
]

const typeFilterIndicatorStyle = computed(() => ({
  transform: `translate(${typeFilterIndicatorOffset.value}px, ${typeFilterIndicatorTop.value}px)`,
  width: `${typeFilterIndicatorWidth.value}px`,
  height: `${typeFilterIndicatorHeight.value}px`,
}))

let typeFilterResizeObserver: ResizeObserver | undefined
let typeFilterResizeFrame = 0
let typeFilterIndicatorUpdateToken = 0

const categoryById = computed(() => {
  const map = new Map<string, Category>()
  for (const category of props.categories) {
    map.set(category.id, category)
  }
  return map
})

const reminderByItemId = computed(() => {
  const map = new Map<string, ReminderAgendaEntry>()
  for (const reminder of props.reminders) {
    const current = map.get(reminder.itemId)
    if (!current || new Date(reminder.triggerAt) < new Date(current.triggerAt)) {
      map.set(reminder.itemId, reminder)
    }
  }
  return map
})

const sortedItems = computed(() => {
  const items = [...props.items]
  items.sort((left, right) => {
    const leftTime = new Date(
      isTrashView.value ? (left.deletedAt ?? left.updatedAt) : left.updatedAt,
    ).getTime()
    const rightTime = new Date(
      isTrashView.value ? (right.deletedAt ?? right.updatedAt) : right.updatedAt,
    ).getTime()
    return sortOrder.value === 'desc' ? rightTime - leftTime : leftTime - rightTime
  })
  return items
})

const resultCount = computed(() => `${sortedItems.value.length} 条内容`)

let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(searchValue, (keyword) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => emit('search', keyword.trim()), 250)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
  typeFilterIndicatorUpdateToken += 1
  cancelAnimationFrame(typeFilterResizeFrame)
  typeFilterResizeObserver?.disconnect()
  typeFilterResizeObserver = undefined
  window.removeEventListener('keydown', handleGlobalSearchShortcut)
})

function handleGlobalSearchShortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
    event.preventDefault()
    searchInputRef.value?.focus()
  }
}

function setTypeFilter(filter: ListTypeFilter) {
  if (filter === props.typeFilter) return
  emit('changeTypeFilter', filter)
}

function focusTypeFilters() {
  typeFilterRef.value?.querySelector<HTMLButtonElement>('.type-filter-chip')?.focus()
}

/** 测量当前选中标签，驱动蓝色胶囊横向滑动切换。 */
async function updateTypeFilterIndicator() {
  const updateToken = ++typeFilterIndicatorUpdateToken
  const track = typeFilterRef.value
  if (!track) {
    typeFilterIndicatorVisible.value = false
    return
  }

  const activeLabel = track.querySelector<HTMLElement>(
    '.type-filter-chip.active .type-filter-label',
  )
  if (!activeLabel) {
    typeFilterIndicatorVisible.value = false
    return
  }

  const trackRect = track.getBoundingClientRect()
  const labelRect = activeLabel.getBoundingClientRect()
  const nextOffset = labelRect.left - trackRect.left
  const nextTop = labelRect.top - trackRect.top
  const nextWidth = labelRect.width
  const nextHeight = labelRect.height
  const wasVisible = typeFilterIndicatorVisible.value

  if (!wasVisible) {
    typeFilterIndicatorInstant.value = true
    typeFilterIndicatorOffset.value = nextOffset
    typeFilterIndicatorTop.value = nextTop
    typeFilterIndicatorWidth.value = nextWidth
    typeFilterIndicatorHeight.value = nextHeight
    await nextTick()
    if (updateToken !== typeFilterIndicatorUpdateToken) return
    void track.offsetWidth
    typeFilterIndicatorInstant.value = false
    typeFilterIndicatorVisible.value = true
    return
  }

  typeFilterIndicatorOffset.value = nextOffset
  typeFilterIndicatorTop.value = nextTop
  typeFilterIndicatorWidth.value = nextWidth
  typeFilterIndicatorHeight.value = nextHeight
  typeFilterIndicatorVisible.value = true
}

watch(
  () => props.typeFilter,
  async () => {
    await nextTick()
    await updateTypeFilterIndicator()
  },
)

function toggleSortOrder() {
  sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc'
}

function resolveCategory(item: ItemSummary) {
  if (!item.categoryId) return undefined
  return categoryById.value.get(item.categoryId)
}

function resolveReminderLabel(item: ItemSummary) {
  if (isTrashView.value) return ''
  const reminder = reminderByItemId.value.get(item.id)
  if (reminder) return formatReminderLabel(reminder.triggerAt)
  if (item.dueAt) return formatReminderLabel(item.dueAt)
  return ''
}

/** 列表时间展示为相对文案，贴近设计稿中的「今天时刻 / 昨天」。 */
function formatListDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const startOfDate = new Date(date)
  startOfDate.setHours(0, 0, 0, 0)
  const dayDiff = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86_400_000)

  if (dayDiff === 0) {
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }
  if (dayDiff === 1) return '昨天'
  if (dayDiff > 1 && dayDiff < 7) return `${dayDiff} 天前`

  return date.toLocaleDateString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
  })
}

function formatReminderLabel(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const timeText = date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const startOfDate = new Date(date)
  startOfDate.setHours(0, 0, 0, 0)
  const dayDiff = Math.round((startOfDate.getTime() - startOfToday.getTime()) / 86_400_000)

  if (dayDiff === 0) return `今天 ${timeText}`
  if (dayDiff === 1) return `明天 ${timeText}`
  if (dayDiff === -1) return `昨天 ${timeText}`
  return `${formatListDate(value)} ${timeText}`
}

/** 回收站列表展示剩余保留天数，便于用户决定是否恢复。 */
function formatTrashMeta(item: ItemSummary) {
  const deletedAt = item.deletedAt ? new Date(item.deletedAt).getTime() : Number.NaN
  if (Number.isNaN(deletedAt)) {
    return item.type === 'todo' ? '待办' : '笔记'
  }

  const expiresAt = deletedAt + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000
  const remainingDays = Math.max(0, Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000)))
  const typeLabel = item.type === 'todo' ? '待办' : '笔记'
  return remainingDays <= 0
    ? `${typeLabel} · 即将彻底删除`
    : `${typeLabel} · 剩余 ${remainingDays} 天`
}

onMounted(async () => {
  window.addEventListener('keydown', handleGlobalSearchShortcut)
  await nextTick()
  await updateTypeFilterIndicator()
  if (!typeFilterRef.value || typeof ResizeObserver === 'undefined') return
  typeFilterResizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(typeFilterResizeFrame)
    typeFilterResizeFrame = requestAnimationFrame(() => {
      void updateTypeFilterIndicator()
    })
  })
  typeFilterResizeObserver.observe(typeFilterRef.value)
})
</script>

<style scoped lang="scss">
.list-pane {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  padding: 20px 16px 16px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}

.list-header {
  display: grid;
  gap: 6px;
}

.list-header h1 {
  margin: 0;
  overflow: hidden;
  color: var(--dw-color-text);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-subtitle {
  margin: 0;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
  line-height: 1.5;
}

.search-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 16px;
}

.search-input {
  flex: 1;
  min-width: 0;
}

.search-input :deep(.ant-input-affix-wrapper) {
  min-height: 36px;
  padding-inline: 12px;
  border-color: var(--dw-color-border);
  border-radius: 999px;
  background: var(--dw-color-surface);
}

.search-input :deep(.ant-input-affix-wrapper-focused),
.search-input :deep(.ant-input-affix-wrapper:hover) {
  border-color: var(--dw-color-primary);
}

.search-prefix-icon {
  color: var(--dw-color-text-disabled);
  font-size: 14px;
}

.toolbar-icon-button {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  color: var(--dw-color-text-secondary);
}

.toolbar-icon-button:hover {
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
}

.type-filters {
  position: relative;
  display: flex;
  align-items: stretch;
  width: 100%;
  margin-top: 14px;
  padding: 6px;
  border: 1px solid var(--dw-color-border);
  border-radius: 999px;
  background: var(--dw-color-surface);
}

.type-filter-indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--dw-color-primary);
  opacity: 0;
  pointer-events: none;
  transition:
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
    width 420ms cubic-bezier(0.22, 1, 0.36, 1),
    height 420ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity var(--dw-motion-standard) ease;
  will-change: transform, width, height;
}

.type-filter-indicator.visible {
  opacity: 1;
}

.type-filter-indicator.instant {
  transition: none !important;
}

.type-filter-chip {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 0;
  flex: 1 1 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  color: var(--dw-color-text);
  background: transparent;
  cursor: pointer;
}

.type-filter-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 26px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  transition: color 220ms ease;
}

.type-filter-chip:hover:not(.active) .type-filter-label {
  color: var(--dw-color-primary);
}

.type-filter-chip.active .type-filter-label {
  color: var(--dw-color-on-accent);
}

.type-filter-chip:focus-visible {
  outline: none;
}

.type-filter-chip:focus-visible .type-filter-label {
  outline: 2px solid color-mix(in srgb, var(--dw-color-primary) 45%, transparent);
  outline-offset: 1px;
}

.list-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 12px 0 10px;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
}

.sort-button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  color: var(--dw-color-text-tertiary);
  background: transparent;
  cursor: pointer;
}

.sort-button:hover {
  color: var(--dw-color-text-secondary);
}

.sort-icon {
  font-size: 10px;
}

.reminder-agenda {
  display: grid;
  gap: 6px;
  margin: 0 0 12px;
  padding: 10px;
  border: 1px solid var(--dw-color-warning-border);
  border-radius: 10px;
  background: var(--dw-color-warning-soft);
}

.agenda-title {
  margin: 0;
  color: var(--dw-color-warning);
  font-size: 12px;
  font-weight: 650;
}

.agenda-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 3px 0;
}

.agenda-item {
  --ant-btn-border-width: 1px;
  --ant-btn-border-color: transparent;
  --ant-btn-border-color-hover: transparent;
  --ant-btn-border-color-active: transparent;
  display: grid;
  min-width: 0;
  flex: 1;
  grid-template-columns: 54px minmax(0, 1fr);
  gap: 8px;
  padding: 0;
  border: 1px solid transparent !important;
  border-color: transparent !important;
  color: var(--dw-color-text-secondary);
  box-shadow: none;
  text-align: left;
}

.agenda-item:hover,
.agenda-item:active,
.agenda-item:focus-visible {
  border-color: transparent !important;
  outline: none;
  box-shadow: none;
}

.agenda-copy {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.agenda-copy small {
  flex: 0 0 auto;
  padding: 1px 5px;
  border-radius: 999px;
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
  font-size: 10px;
}

.agenda-actions {
  display: flex;
  gap: 2px;
}

.agenda-status {
  color: var(--dw-color-warning);
  font-size: 12px;
}

.agenda-status.missed {
  color: var(--dw-color-error);
}

.agenda-status.fired {
  color: var(--dw-color-info);
}

.item-list {
  display: flex;
  overflow: auto;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.item-row {
  --ant-btn-border-width: 1px;
  --ant-btn-border-color: var(--dw-color-border);
  --ant-btn-border-color-hover: var(--dw-color-border);
  --ant-btn-border-color-active: var(--dw-color-border);
  display: flex;
  align-items: flex-start;
  width: 100%;
  gap: 10px;
  height: auto;
  margin: 0;
  padding: 14px;
  border: 1px solid var(--dw-color-border) !important;
  border-radius: 12px;
  color: var(--dw-color-text);
  background: var(--dw-color-surface);
  box-shadow: none;
  text-align: left;
}

.item-row:hover,
.item-row:active,
.item-row:focus-visible {
  --ant-btn-border-width: 1px;
  border: 1px solid var(--dw-color-border) !important;
  outline: none;
  box-shadow: none;
  background: var(--dw-color-surface);
}

.item-row:hover {
  background: color-mix(in srgb, var(--dw-color-hover) 55%, var(--dw-color-surface));
}

.item-row.selected,
.item-row.selected:hover,
.item-row.selected:active,
.item-row.selected:focus-visible {
  z-index: 1;
  border: 1px solid var(--dw-color-primary) !important;
  border-radius: 12px;
  background: color-mix(in srgb, var(--dw-color-primary-soft) 70%, var(--dw-color-surface));
  box-shadow: none;
}

.todo-checkbox {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  margin-top: 2px;
  place-items: center;
  border: 1.5px solid var(--dw-color-text-disabled);
  border-radius: 4px;
  color: var(--dw-color-on-accent);
  font-size: 12px;
}

.todo-checkbox.done {
  border-color: var(--dw-color-primary);
  background: var(--dw-color-primary);
}

.note-icon {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  margin-top: 2px;
  place-items: center;
  color: var(--dw-color-text-disabled);
  font-size: 15px;
}

.note-icon.selected {
  color: var(--dw-color-primary);
}

.item-body {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 4px;
}

.item-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.item-title-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
}

.item-title,
.item-preview {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-title {
  min-width: 0;
  color: var(--dw-color-text);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.35;
}

.type-badge {
  flex: 0 0 auto;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  line-height: 1.4;
}

.type-badge.note {
  color: var(--dw-color-text-tertiary);
  background: var(--dw-color-surface-disabled);
}

.type-badge.todo {
  color: #7a5af8;
  background: rgb(122 90 248 / 10%);
}

.updated-date {
  flex: 0 0 auto;
  color: var(--dw-color-text-disabled);
  font-size: 12px;
  line-height: 1.35;
  white-space: nowrap;
}

.item-preview {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.4;
}

.item-title mark,
.item-preview mark {
  padding: 0 1px;
  border-radius: 2px;
  color: inherit;
  background: var(--dw-color-highlight);
}

.item-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 18px;
  margin-top: 2px;
}

.item-meta {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
}

.row-actions {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  color: var(--dw-color-text-disabled);
  font-size: 12px;
}

.favorite {
  color: var(--dw-color-favorite);
  font-size: 14px;
  line-height: 1;
}

.reminder-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dw-color-text-tertiary);
  white-space: nowrap;
}

.reminder-meta :deep(svg) {
  font-size: 12px;
}

.loading-state,
.empty-state {
  display: grid;
  min-height: 250px;
  flex: 1;
  place-items: center;
  color: var(--dw-color-text-tertiary);
}

.empty-state {
  align-content: center;
  gap: 12px;
  text-align: center;
}

.empty-state-image {
  width: min(100%, 90px);
  height: auto;
}

.empty-state-description {
  margin: 0;
}

@media (max-width: 1040px) {
  .list-pane {
    padding: 16px 12px;
  }

  .list-header h1 {
    font-size: 24px;
  }

  .item-row {
    padding: 12px;
  }

  .type-badge {
    display: none;
  }
}
</style>
