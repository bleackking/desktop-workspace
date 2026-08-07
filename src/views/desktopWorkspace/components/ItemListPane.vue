<template>
  <main class="list-pane">
    <header class="list-header">
      <div>
        <h1>{{ title }}</h1>
        <p v-if="isTrashView" class="list-subtitle">回收站条目保留 7 天，到期后自动彻底删除</p>
      </div>
    </header>
    <Input
      v-model:value="searchValue"
      ref="searchInputRef"
      allow-clear
      :placeholder="isTrashView ? '搜索回收站' : '搜索标题和正文'"
      class="search-input"
    />
    <p class="result-count">{{ resultCount }}</p>
    <section v-if="isTodayView && reminders.length" class="reminder-agenda">
      <p class="agenda-title">今日提醒</p>
      <div v-for="reminder in reminders" :key="reminder.id" class="agenda-row">
        <Button
          class="agenda-item"
          type="text"
          :auto-insert-space="false"
          @click="emit('select', reminder.itemId)"
          ><span :class="['agenda-status', reminder.status]">{{
            reminder.status === 'missed'
              ? '错过'
              : reminder.status === 'fired'
                ? '待处理'
                : new Date(reminder.triggerAt).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
          }}</span
          ><span class="agenda-copy">
            <span>{{ reminder.title }}</span>
            <small v-if="reminder.recurring">重复</small>
          </span></Button
        ><span v-if="reminder.status === 'fired'" class="agenda-actions"
          ><Button size="small" type="link" @click="emit('completeReminder', reminder.id)"
            >完成</Button
          ><Button size="small" type="link" @click="emit('snoozeReminder', reminder.id)"
            >稍后</Button
          ><Button size="small" type="link" danger @click="emit('dismissReminder', reminder.id)"
            >忽略</Button
          ></span
        >
      </div>
    </section>
    <div v-if="isLoading" class="loading-state">正在加载本地条目…</div>
    <div v-else-if="!items.length" class="empty-state">
      <img class="empty-state-image" :src="emptyListIllustration" alt="" />
      <p class="empty-state-description">
        {{ isTrashView ? '回收站是空的。' : '记下一件事，开始你的工作台。' }}
      </p>
    </div>
    <div v-else v-subtle-scrollbar class="item-list dw-scrollable">
      <Button
        v-for="item in items"
        :key="item.id"
        class="item-row"
        :class="{ selected: item.id === selectedItemId }"
        type="text"
        block
        :auto-insert-space="false"
        @click="emit('select', item.id)"
        ><span
          v-if="item.type === 'todo' && !isTrashView"
          class="todo-checkbox"
          :class="{ done: item.todoStatus === 'completed' }"
          @click.stop="emit('complete', item)"
          >{{ item.todoStatus === 'completed' ? '✓' : '' }}</span
        ><span v-else class="note-icon"><img :src="noteIcon" alt="" /></span
        ><span class="item-content"
          ><span class="item-title"
            ><template v-if="item.searchHighlight?.title.length"
              ><template v-for="(segment, index) in item.searchHighlight.title" :key="index"
                ><mark v-if="segment.highlighted">{{ segment.text }}</mark
                ><template v-else>{{ segment.text }}</template></template
              ></template
            ><template v-else>{{ item.title || item.contentPreview || '无标题' }}</template></span
          ><span v-if="item.contentPreview" class="item-preview"
            ><template v-if="item.searchHighlight?.contentPreview.length"
              ><template
                v-for="(segment, index) in item.searchHighlight.contentPreview"
                :key="index"
                ><mark v-if="segment.highlighted">{{ segment.text }}</mark
                ><template v-else>{{ segment.text }}</template></template
              ></template
            ><template v-else>{{ item.contentPreview }}</template></span
          ><span class="item-meta">{{
            isTrashView
              ? formatTrashMeta(item)
              : item.tags.map((tag) => `#${tag.name}`).join(' ') ||
                (item.type === 'todo' ? '待办' : '笔记')
          }}</span></span
        ><span class="row-actions"
          ><span v-if="item.isFavorite && !isTrashView" class="favorite">★</span
          ><span class="updated-date">{{
            formatListDate(isTrashView ? (item.deletedAt ?? item.updatedAt) : item.updatedAt)
          }}</span></span
        ></Button
      >
    </div>
  </main>
</template>

<script setup lang="ts">
/** 条目列表面板：展示当前查询结果，并提供搜索、选择与待办完成操作。 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Button, Input } from 'antdv-next'
import type { ItemSummary } from '@shared/items'
import type { ReminderAgendaEntry } from '@shared/reminders'
import emptyListIllustration from '@/assets/images/empty_01.svg'
import noteIcon from '@/assets/images/notes.svg'

const TRASH_RETENTION_DAYS = 7

const props = defineProps<{
  items: ItemSummary[]
  reminders: ReminderAgendaEntry[]
  selectedItemId: string
  isLoading: boolean
  title: string
  isTrashView?: boolean
}>()
const emit = defineEmits<{
  select: [itemId: string]
  complete: [item: ItemSummary]
  search: [keyword: string]
  completeReminder: [instanceId: string]
  dismissReminder: [instanceId: string]
  snoozeReminder: [instanceId: string]
}>()
const searchInputRef = ref<{ focus: () => void }>()
const searchValue = ref('')
const isTrashView = computed(() => Boolean(props.isTrashView))
const isTodayView = computed(() => props.title === '今日')
const resultCount = computed(() =>
  isTodayView.value
    ? `今天有 ${props.items.length} 条记录，${props.reminders.length} 个提醒`
    : isTrashView.value
      ? `${props.items.length} 条待清理`
      : `${props.items.length} 条记录`,
)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchValue, (keyword) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => emit('search', keyword.trim()), 250)
})
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
  window.removeEventListener('keydown', handleGlobalSearchShortcut)
})

function handleGlobalSearchShortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
    event.preventDefault()
    searchInputRef.value?.focus()
  }
}

function formatListDate(value: string) {
  return new Date(value).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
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

onMounted(() => window.addEventListener('keydown', handleGlobalSearchShortcut))
</script>

<style scoped lang="scss">
.list-pane {
  min-width: 0;
  padding: 22px 18px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.list-header h1 {
  margin: 0;
  color: var(--dw-color-text);
  font-size: 24px;
}
.list-subtitle {
  margin: 6px 0 0;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
  line-height: 1.5;
}
.search-input {
  margin-top: 18px;
}
.result-count {
  margin: 12px 0 8px;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
}
.reminder-agenda {
  display: grid;
  gap: 6px;
  margin: 0 0 12px;
  padding: 10px;
  border: 1px solid var(--dw-color-warning-border);
  border-radius: 8px;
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
  overflow: auto;
  max-height: calc(100vh - 205px);
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-radius);
  background: var(--dw-color-surface);
}

.item-row {
  --ant-btn-border-width: 1px;
  --ant-btn-border-color: transparent;
  --ant-btn-border-color-hover: transparent;
  --ant-btn-border-color-active: transparent;
  display: flex;
  align-items: flex-start;
  width: 100%;
  gap: 10px;
  height: auto;
  padding: 13px 12px;
  border: 1px solid transparent !important;
  border-bottom: 1px solid var(--dw-color-border-secondary) !important;
  border-radius: 0;
  color: var(--dw-color-text);
  background: var(--dw-color-surface);
  box-shadow: none;
  text-align: left;
}
.item-row:last-child {
  border-bottom-color: transparent !important;
}
.item-row:hover,
.item-row:active,
.item-row:focus-visible {
  --ant-btn-border-width: 1px;
  border: 1px solid transparent !important;
  border-bottom: 1px solid var(--dw-color-border-secondary) !important;
  outline: none;
  box-shadow: none;
}
.item-row:last-child:hover,
.item-row:last-child:active,
.item-row:last-child:focus-visible {
  border-bottom-color: transparent !important;
}
.item-row:hover,
.item-row.selected {
  background: var(--dw-color-selected);
}
.item-row.selected {
  box-shadow: inset 3px 0 0 var(--dw-color-primary);
}
.todo-checkbox {
  display: grid;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  margin-top: 2px;
  place-items: center;
  border: 2px solid var(--dw-color-text-disabled);
  border-radius: 4px;
  color: var(--dw-color-on-accent);
  font-size: 13px;
}
.todo-checkbox.done {
  border-color: var(--dw-color-primary);
  background: var(--dw-color-primary);
}
.note-icon {
  display: grid;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  margin-top: 2px;
  place-items: center;
}
.note-icon img {
  width: 14px;
  height: auto;
}
.item-content {
  display: grid;
  min-width: 0;
  flex: 1;
  gap: 4px;
}
.item-title,
.item-preview {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-title {
  font-size: 15px;
  font-weight: 600;
}
.item-preview {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}
.item-title mark,
.item-preview mark {
  padding: 0 1px;
  border-radius: 2px;
  color: inherit;
  background: var(--dw-color-highlight);
}
.item-meta {
  color: var(--dw-color-text-disabled);
  font-size: 11px;
}
.row-actions {
  display: grid;
  flex-shrink: 0;
  justify-items: end;
  gap: 6px;
  color: var(--dw-color-text-disabled);
  font-size: 11px;
}
.updated-date {
  white-space: nowrap;
}
.favorite {
  color: var(--dw-color-favorite);
  font-size: 16px;
}
.loading-state,
.empty-state {
  display: grid;
  min-height: 250px;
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
    padding: 18px 14px;
  }
  .list-header h1 {
    font-size: 22px;
  }
  .item-row {
    gap: 10px;
    padding: 13px 11px;
  }
  .item-title {
    font-size: 15px;
  }
  .row-actions {
    display: none;
  }
}
</style>
