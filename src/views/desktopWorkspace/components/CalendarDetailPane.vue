<template>
  <aside class="calendar-detail">
    <template v-if="item">
      <section class="detail-card">
        <header class="detail-heading">
          <strong>{{ displayTitle(item) }}</strong>
          <div class="heading-actions">
            <Button
              type="text"
              :aria-label="item.isFavorite ? '取消收藏' : '收藏事项'"
              @click="emit('update', { isFavorite: !item.isFavorite })"
            >
              <StarFilled v-if="item.isFavorite" class="favorite-icon" />
              <StarOutlined v-else />
            </Button>
            <Button type="text" aria-label="关闭详情" @click="emit('close')">
              <CloseOutlined />
            </Button>
          </div>
        </header>

        <div v-subtle-scrollbar class="detail-content dw-scrollable">
          <div class="detail-title-row">
            <button
              v-if="item.type === 'todo'"
              class="detail-check"
              :class="{ checked: item.todoStatus === 'completed' }"
              type="button"
              :aria-label="item.todoStatus === 'completed' ? '标记为未完成' : '标记为完成'"
              @click="toggleComplete"
            >
              <CheckOutlined v-if="item.todoStatus === 'completed'" />
            </button>
            <Input
              class="detail-title"
              :value="item.title"
              placeholder="无标题事项"
              @update:value="emit('update', { title: String($event) })"
            />
            <Tag v-if="item.type === 'todo'" color="purple">
              {{ item.todoStatus === 'completed' ? '完成' : '待办' }}
            </Tag>
          </div>

          <Input.TextArea
            class="detail-description"
            :value="item.content"
            auto-size
            placeholder="添加事项说明或笔记内容"
            @update:value="emit('update', { content: String($event) })"
          />

          <div class="detail-properties">
            <section class="property-row property-time">
              <label><ClockCircleOutlined /> 时间</label>
              <div class="date-field-stack">
                <DatePicker
                  :value="formatPickerValue(item.scheduledStartAt)"
                  show-time
                  value-format="YYYY-MM-DDTHH:mm"
                  format="YYYY-MM-DD HH:mm"
                  placeholder="未安排"
                  @update:value="handleStartChange"
                />
                <span v-if="item.scheduledStartAt">至</span>
                <DatePicker
                  v-if="item.scheduledStartAt"
                  :value="formatPickerValue(item.scheduledEndAt)"
                  show-time
                  value-format="YYYY-MM-DDTHH:mm"
                  format="YYYY-MM-DD HH:mm"
                  placeholder="结束时间"
                  @update:value="handleEndChange"
                />
                <Button
                  v-if="item.scheduledStartAt"
                  type="link"
                  class="clear-schedule"
                  @click="emit('schedule', item.id, null, null)"
                >
                  取消安排
                </Button>
              </div>
            </section>

            <section class="property-row">
              <label><PushpinOutlined /> 类型</label>
              <Select
                :value="item.type"
                :options="typeOptions"
                @change="emit('update', { type: $event as ItemType })"
              />
            </section>

            <section class="property-row">
              <label><FolderOutlined /> 分类</label>
              <Select
                :value="item.categoryId ?? undefined"
                allow-clear
                placeholder="未分类"
                :options="categoryOptions"
                @change="emit('update', { categoryId: ($event ?? null) as string | null })"
              />
            </section>

            <section class="property-row">
              <label><TagsOutlined /> 标签</label>
              <Select
                mode="multiple"
                :value="item.tags.map((tag) => tag.id)"
                :options="tagOptions"
                placeholder="暂无标签"
                @change="emit('update', { tagIds: $event as string[] })"
              />
            </section>
          </div>

          <section class="reminder-details">
            <div class="reminder-heading"><BellOutlined /> 提醒设置</div>
            <ReminderConfirmPanel :item-id="item.id" @created="emit('reminderCreated')" />
          </section>

          <dl class="detail-metadata">
            <div><dt>创建</dt><dd>{{ formatDateTime(item.createdAt) }}</dd></div>
            <div><dt>更新</dt><dd>{{ formatDateTime(item.updatedAt) }}</dd></div>
          </dl>
        </div>

        <footer class="detail-footer">
          <small>{{ saveStateText }}</small>
          <div>
            <Button type="primary" @click="emit('archive')"><InboxOutlined /> 归档</Button>
            <Button type="primary" danger @click="emit('remove')">
              <DeleteOutlined /> 删除
            </Button>
          </div>
        </footer>
      </section>
    </template>

    <section v-else class="detail-empty">
      <CalendarOutlined />
      <strong>选择一个日程</strong>
      <p>查看详情，或从待安排列表拖入日历开始规划。</p>
    </section>

    <section class="agenda-section">
      <header>
        <strong>当日议程</strong>
        <span>{{ formatAgendaDate(agendaDate) }}</span>
      </header>
      <div
        v-if="agendaItems.length"
        v-subtle-scrollbar
        class="agenda-list dw-scrollable"
      >
        <button
          v-for="agendaItem in agendaItems"
          :key="agendaItem.id"
          type="button"
          :class="{ active: agendaItem.id === item?.id }"
          :style="getAgendaColorStyle(agendaItem)"
          @click="emit('select', agendaItem.id)"
        >
          <i></i>
          <time>{{ formatAgendaItemTime(agendaItem) }}</time>
          <span>
            <strong>{{ displayTitle(agendaItem) }}</strong>
            <small>{{ itemContentPreview(agendaItem) || typeLabel(agendaItem) }}</small>
          </span>
        </button>
      </div>
      <p v-else class="agenda-empty">这一天还没有安排</p>
    </section>

    <section class="day-preview">
      <header>
        <strong>日视图预览</strong>
        <span>{{ formatAgendaDate(agendaDate) }}</span>
      </header>
      <div class="preview-scale">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
      </div>
      <div class="preview-track">
        <i
          v-for="agendaItem in agendaItems"
          :key="agendaItem.id"
          :style="getPreviewStyle(agendaItem, agendaDate)"
        ></i>
      </div>
    </section>
  </aside>
</template>

<script setup lang="ts">
/** 日历详情栏：提供紧凑编辑、归档删除、当日议程与时间分布预览。 */
import {
  BellOutlined,
  CalendarOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  FolderOutlined,
  InboxOutlined,
  PushpinOutlined,
  StarFilled,
  StarOutlined,
  TagsOutlined,
} from '@antdv-next/icons'
import type { Dayjs } from 'dayjs'
import { Button, DatePicker, Input, Select, Tag } from 'antdv-next'
import { computed, type CSSProperties } from 'vue'
import type {
  Category,
  ItemDetail,
  ItemSummary,
  ItemType,
  Tag as ItemTag,
  UpdateItemInput,
} from '@shared/items'
import type { SaveState } from '@/composables/useItemAutoSave'
import ReminderConfirmPanel from './ReminderConfirmPanel.vue'

type PickerValue = string | Dayjs | Dayjs[] | null

const props = defineProps<{
  item: ItemDetail | undefined
  categories: Category[]
  tags: ItemTag[]
  saveState: SaveState
  agendaItems: ItemSummary[]
  agendaDate: Date
}>()
const emit = defineEmits<{
  close: []
  select: [itemId: string]
  update: [patch: UpdateItemInput]
  schedule: [itemId: string, startAt: string | null, endAt: string | null]
  archive: []
  remove: []
  reminderCreated: []
}>()

const typeOptions = [
  { label: '笔记', value: 'note' },
  { label: '待办', value: 'todo' },
]
const categoryOptions = computed(() =>
  props.categories.map((category) => ({ label: category.name, value: category.id })),
)
const tagOptions = computed(() =>
  props.tags.map((tag) => ({ label: tag.name, value: tag.id })),
)
const saveStateText = computed(
  () => ({ idle: '等待编辑', saving: '保存中…', saved: '已自动保存', failed: '保存失败' })[
    props.saveState
  ],
)
function displayTitle(item: Pick<ItemDetail, 'title'>) {
  return item.title.trim() || '无标题事项'
}

function itemContentPreview(item: ItemSummary) {
  return item.contentPreview
}

function typeLabel(item: Pick<ItemSummary, 'type'>) {
  return item.type === 'todo' ? '待办' : '笔记'
}

function toggleComplete() {
  if (!props.item || props.item.type !== 'todo') return
  emit('update', {
    todoStatus: props.item.todoStatus === 'completed' ? 'pending' : 'completed',
  })
}

function handleStartChange(value: PickerValue) {
  if (!props.item) return
  const startAt = pickerValueToIso(value)
  if (!startAt) {
    emit('schedule', props.item.id, null, null)
    return
  }
  const currentDuration = props.item.scheduledStartAt && props.item.scheduledEndAt
    ? new Date(props.item.scheduledEndAt).getTime()
      - new Date(props.item.scheduledStartAt).getTime()
    : 60 * 60000
  emit(
    'schedule',
    props.item.id,
    startAt,
    new Date(new Date(startAt).getTime() + currentDuration).toISOString(),
  )
}

function handleEndChange(value: PickerValue) {
  if (!props.item?.scheduledStartAt) return
  const endAt = pickerValueToIso(value)
  if (endAt) emit('schedule', props.item.id, props.item.scheduledStartAt, endAt)
}

function pickerValueToIso(value: PickerValue) {
  const selected = Array.isArray(value) ? value[0] : value
  if (!selected) return null
  return typeof selected === 'string' ? new Date(selected).toISOString() : selected.toISOString()
}

function formatPickerValue(value: string | null) {
  return value ? toLocalInputValue(new Date(value)) : ''
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

function formatAgendaDate(date: Date) {
  return `${date.getMonth() + 1}月${date.getDate()}日 周${'日一二三四五六'[date.getDay()]}`
}

function formatTime(value: string | null) {
  if (!value) return '--:--'
  const date = new Date(value)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function formatAgendaItemTime(item: ItemSummary) {
  if (!item.scheduledStartAt) return '--:--'
  const startAt = new Date(item.scheduledStartAt)
  const dayStart = startOfLocalDay(props.agendaDate)
  return startAt.getTime() < dayStart.getTime()
    ? '00:00'
    : formatTime(item.scheduledStartAt)
}

function getCategory(item: Pick<ItemSummary, 'categoryId'>) {
  return props.categories.find((category) => category.id === item.categoryId)
}

function getAgendaColorStyle(item: Pick<ItemSummary, 'categoryId' | 'type'>): CSSProperties {
  const fallback = item.type === 'todo' ? '#3978f6' : '#8a66dc'
  return { '--agenda-color': getCategory(item)?.color ?? fallback } as CSSProperties
}

function getPreviewStyle(item: ItemSummary, day: Date): CSSProperties {
  if (!item.scheduledStartAt || !item.scheduledEndAt) return {}
  const dayStart = startOfLocalDay(day)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  const segmentStart = Math.max(
    new Date(item.scheduledStartAt).getTime(),
    dayStart.getTime(),
  )
  const segmentEnd = Math.min(new Date(item.scheduledEndAt).getTime(), dayEnd.getTime())
  if (segmentEnd <= segmentStart) return {}
  const startMinutes = (segmentStart - dayStart.getTime()) / 60000
  const durationMinutes = Math.max(30, (segmentEnd - segmentStart) / 60000)
  const color = getCategory(item)?.color ?? (item.type === 'todo' ? '#3978f6' : '#8a66dc')
  return {
    left: `${(startMinutes / 1440) * 100}%`,
    width: `${Math.min(
      100 - (startMinutes / 1440) * 100,
      (durationMinutes / 1440) * 100,
    )}%`,
    background: color,
  }
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function toLocalInputValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hour}:${minute}`
}
</script>

<style scoped lang="scss">
.calendar-detail {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  background: var(--dw-color-surface);
}

.calendar-detail > .agenda-section {
  margin-top: auto;
}

.detail-card {
  display: flex;
  min-height: 410px;
  flex: 0 1 540px;
  flex-direction: column;
  overflow: hidden;
  border-bottom: 1px solid var(--dw-color-border);
}

.detail-heading,
.detail-title-row,
.heading-actions,
.property-row,
.date-field-stack,
.detail-footer,
.detail-footer > div {
  display: flex;
  align-items: center;
}

.detail-heading {
  height: 62px;
  flex: 0 0 62px;
  justify-content: space-between;
  padding: 0 12px 0 24px;
  border-bottom: 1px solid var(--dw-color-border);
}

.detail-heading > strong {
  max-width: 210px;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.heading-actions {
  gap: 2px;
}

.favorite-icon {
  color: #f4b63d;
}

.detail-content {
  min-height: 0;
  flex: 1 1 auto;
  padding: 20px 24px 16px;
  overflow-y: auto;
}

.detail-title-row {
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 10px;
}

.detail-check {
  display: grid;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  margin-top: 6px;
  place-items: center;
  border: 1.5px solid var(--dw-color-text-tertiary);
  border-radius: 5px;
  color: var(--dw-color-on-accent);
  background: transparent;
}

.detail-check.checked {
  border-color: var(--dw-color-primary);
  background: var(--dw-color-primary);
}

.detail-title {
  min-width: 0;
  flex: 1 1 auto;
  border: 0;
  box-shadow: none;
  font-size: 17px;
  font-weight: 700;
}

.detail-title:hover,
.detail-title:focus {
  border: 0;
  box-shadow: none;
}

.detail-description {
  margin-bottom: 18px;
  padding: 0;
  border: 0;
  border-radius: 0;
  color: var(--dw-color-text-secondary);
  background: transparent;
  box-shadow: none;
  font-size: 12px;
  line-height: 1.65;
  outline: none;
  overflow-y: hidden !important;
  resize: none;
  scrollbar-width: none;
}

.detail-description::-webkit-scrollbar {
  display: none;
}

.detail-description:hover,
.detail-description:focus {
  border: 0;
  background: transparent;
  box-shadow: none;
  outline: none;
  overflow-y: hidden !important;
}

.detail-properties {
  display: grid;
  gap: 1px;
  padding-top: 10px;
  border-top: 1px solid var(--dw-color-border-secondary);
}

.property-row {
  min-height: 42px;
  align-items: flex-start;
  gap: 10px;
}

.property-time {
  margin-bottom: 8px;
}

.property-row > label {
  display: flex;
  width: 68px;
  flex: 0 0 68px;
  align-items: center;
  gap: 7px;
  padding-top: 8px;
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.property-row :deep(.ant-select),
.property-row :deep(.ant-picker) {
  min-width: 0;
  flex: 1 1 auto;
}

.date-field-stack {
  min-width: 0;
  flex: 1 1 auto;
  flex-wrap: wrap;
  gap: 6px;
}

.date-field-stack > span {
  color: var(--dw-color-text-tertiary);
  font-size: 10px;
}

.clear-schedule {
  height: auto;
  padding: 0;
  font-size: 10px;
}

.reminder-details {
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--dw-color-border-secondary);
}

.reminder-heading {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.reminder-details :deep(.reminder-panel) {
  margin-top: 12px;
}

.detail-metadata {
  display: grid;
  gap: 6px;
  margin: 18px 0 0;
  color: var(--dw-color-text-tertiary);
  font-size: 10px;
}

.detail-metadata div {
  display: grid;
  grid-template-columns: 46px 1fr;
}

.detail-metadata dt,
.detail-metadata dd {
  margin: 0;
}

.detail-footer {
  min-height: 48px;
  flex: 0 0 48px;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 14px 7px 24px;
  border-top: 1px solid var(--dw-color-border);
}

.detail-footer small {
  color: var(--dw-color-text-tertiary);
  font-size: 10px;
}

.detail-footer > div {
  gap: 6px;
}

.detail-footer > div > :deep(.ant-btn) {
  height: 30px;
  padding-inline: 11px;
  border-radius: 7px;
  font-size: 12px;
}

.detail-empty {
  display: grid;
  min-height: 300px;
  flex: 0 1 540px;
  align-content: center;
  justify-items: center;
  gap: 10px;
  padding: 28px;
  border-bottom: 1px solid var(--dw-color-border);
  color: var(--dw-color-text-tertiary);
  text-align: center;
}

.detail-empty svg { font-size: 34px; color: var(--dw-color-primary); }
.detail-empty strong { color: var(--dw-color-text); font-size: 15px; }
.detail-empty p { max-width: 220px; margin: 0; font-size: 12px; line-height: 1.6; }

.agenda-section {
  display: flex;
  min-height: 150px;
  flex: 0 1 220px;
  flex-direction: column;
  padding: 18px 22px;
  overflow: hidden;
  border-bottom: 1px solid var(--dw-color-border);
}

.agenda-section > header,
.day-preview > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 11px;
}

.agenda-section header span,
.day-preview header span {
  color: var(--dw-color-text-tertiary);
  font-size: 10px;
}

.agenda-list {
  display: grid;
  min-height: 0;
  flex: 1 1 auto;
  align-content: start;
  padding-right: 4px;
  overflow-y: auto;
}

.agenda-list button {
  --agenda-color: var(--dw-color-primary);
  display: grid;
  min-width: 0;
  grid-template-columns: 8px 42px minmax(0, 1fr);
  gap: 7px;
  align-items: center;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--dw-color-text-secondary);
  background: transparent;
  text-align: left;
}

.agenda-list button:hover,
.agenda-list button.active {
  border-color: color-mix(in srgb, var(--agenda-color) 26%, var(--dw-color-border));
  background: color-mix(in srgb, var(--agenda-color) 6%, transparent);
}

.agenda-list button > i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--agenda-color);
}

.agenda-list time {
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.agenda-list button > span {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.agenda-list strong,
.agenda-list small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agenda-list strong {
  color: color-mix(in srgb, var(--agenda-color) 78%, var(--dw-color-text));
  font-size: 11px;
}

.agenda-list small {
  color: var(--dw-color-text-tertiary);
  font-size: 9px;
}

.agenda-empty {
  margin: 48px 0 0;
  color: var(--dw-color-text-tertiary);
  font-size: 11px;
  text-align: center;
}

.day-preview {
  flex: 0 0 146px;
  padding: 16px 22px 20px;
}

.preview-scale {
  display: flex;
  justify-content: space-between;
  color: var(--dw-color-text-tertiary);
  font-size: 9px;
}

.preview-track {
  position: relative;
  height: 54px;
  margin-top: 8px;
  overflow: hidden;
  border: 1px solid var(--dw-color-border);
  border-radius: 7px;
  background: repeating-linear-gradient(
    to right,
    transparent 0,
    transparent calc(12.5% - 1px),
    var(--dw-color-border-secondary) 12.5%
  );
}

.preview-track i {
  position: absolute;
  top: 20px;
  min-width: 2px;
  height: 8px;
  border-radius: 2px;
  opacity: 0.58;
}

.preview-track i:nth-child(3n + 1) { top: 11px; }
.preview-track i:nth-child(3n + 2) { top: 31px; }

@media (max-height: 760px) {
  .detail-card,
  .detail-empty {
    min-height: 330px;
  }

  .agenda-section {
    flex-basis: 170px;
    padding-block: 14px;
  }

  .day-preview {
    flex-basis: 118px;
    padding-block: 12px;
  }

  .preview-track {
    height: 38px;
  }
}
</style>
