<template>
  <section class="calendar-workspace">
    <main ref="calendarMain" class="calendar-main">
      <header class="calendar-toolbar">
        <div class="calendar-heading-row">
          <h1>日历</h1>
          <Input
            v-model:value="searchKeyword"
            class="calendar-search"
            allow-clear
            placeholder="搜索日程、笔记或待办"
            @keydown.enter="focusFirstSearchResult"
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
        </div>
        <div class="calendar-controls">
          <div class="date-navigation">
            <Button @click="goToday">今天</Button>
            <Button class="navigation-arrow" aria-label="上一周期" @click="movePeriod(-1)">
              <LeftOutlined />
            </Button>
            <Button class="navigation-arrow" aria-label="下一周期" @click="movePeriod(1)">
              <RightOutlined />
            </Button>
            <CalendarOutlined class="period-icon" />
            <strong>{{ periodLabel }}</strong>
          </div>
          <div class="calendar-action-controls">
            <Popover :trigger="['click']" placement="bottomRight">
              <template #content>
                <div class="filter-popover">
                  <strong>按分类筛选</strong>
                  <Select
                    v-model:value="categoryFilter"
                    :options="categoryOptions"
                    aria-label="按分类筛选日程"
                  />
                </div>
              </template>
              <Button><FilterOutlined /> 筛选</Button>
            </Popover>
            <Button @click="viewMode = getNextViewMode()"><AppstoreOutlined /> 视图</Button>
            <Popover :trigger="['hover']" placement="bottomRight">
              <template #content><CalendarDragGuide /></template>
              <Button class="more-action" aria-label="查看拖拽待办使用说明">
                <MoreOutlined />
              </Button>
            </Popover>
          </div>
        </div>
        <div class="calendar-mode-row">
          <Segmented v-model:value="viewMode" :options="viewOptions" block />
        </div>
      </header>

      <div v-if="viewMode === 'month'" class="month-view">
        <div class="month-weekdays">
          <span v-for="weekday in weekdayLabels" :key="weekday">{{ weekday }}</span>
        </div>
        <div class="month-grid">
          <button
            v-for="day in monthDays"
            :key="day.key"
            class="month-day"
            :class="{
              muted: !day.inCurrentMonth,
              today: day.isToday,
              selected: isSameCalendarDay(day.date, anchorDate),
            }"
            type="button"
            @click="openDay(day.date)"
          >
            <span class="month-day-number">{{ day.date.getDate() }}</span>
            <span class="month-event-dots">
              <span
                v-for="event in getDayEvents(day.date).slice(0, 5)"
                :key="event.id"
                class="month-event-dot"
                :style="getEventColorStyle(event)"
                :title="`${formatTime(event.scheduledStartAt)} ${displayTitle(event)}`"
                @click.stop="emit('select', event.id)"
              ></span>
              <small v-if="getDayEvents(day.date).length > 5">
                +{{ getDayEvents(day.date).length - 5 }}
              </small>
            </span>
          </button>
        </div>
        <footer class="month-legend">
          <span v-for="category in visibleMonthCategories" :key="category.id">
            <i :style="{ background: category.color }"></i>{{ category.name }}
          </span>
          <span v-if="!visibleMonthCategories.length"><i class="todo-dot"></i>待办</span>
          <span v-if="!visibleMonthCategories.length"><i class="note-dot"></i>笔记</span>
        </footer>
      </div>

      <div v-else ref="timelineView" class="timeline-view">
        <div class="timeline-header" :style="timelineGridStyle">
          <span class="timeline-header-spacer"></span>
          <button
            v-for="day in visibleDays"
            :key="dateKey(day)"
            class="timeline-day-heading"
            :class="{ today: isSameCalendarDay(day, today) }"
            type="button"
            @click="handleDayHeadingClick(day)"
          >
            <span>{{ weekdayLabel(day) }}</span>
            <strong>{{ day.getMonth() + 1 }}/{{ day.getDate() }}</strong>
          </button>
        </div>
        <div ref="timelineScroller" v-subtle-scrollbar class="timeline-scroll dw-scrollable">
          <div class="timeline-grid" :style="timelineGridStyle">
            <div class="time-axis" :style="timelineHeightStyle">
              <span
                v-for="hour in hourLabels"
                :key="hour"
                :style="{ top: `${(hour - START_HOUR) * HOUR_HEIGHT}px` }"
              >
                {{ String(hour).padStart(2, '0') }}:00
              </span>
            </div>
            <div
              v-for="(day, dayIndex) in visibleDays"
              :key="dateKey(day)"
              class="timeline-day-column"
              :class="{ 'is-drop-target': hoverSlot?.dayIndex === dayIndex }"
              :style="timelineHeightStyle"
              @dragover.prevent="handleGridDragOver(dayIndex, $event)"
              @dragleave="handleGridDragLeave(dayIndex, $event)"
              @drop.prevent="handleGridDrop(day, $event)"
            >
              <div
                v-if="hoverSlot?.dayIndex === dayIndex"
                class="drop-slot"
                :style="{ top: `${hoverSlot.top}px` }"
              >
                {{ hoverSlot.label }} 放置到这里
              </div>
              <div
                v-if="isBeforeCalendarDay(day, today)"
                class="elapsed-time-area"
              ></div>
              <div
                v-else-if="isSameCalendarDay(day, today) && currentTimeTop !== null"
                class="elapsed-time-area"
                :style="{ height: `${currentTimeTop}px` }"
              ></div>
              <div
                v-if="isSameCalendarDay(day, today) && currentTimeTop !== null"
                class="current-time-line"
                :style="{ top: `${currentTimeTop}px` }"
              ><i></i></div>
              <button
                v-for="layout in getDayLayouts(day)"
                :key="`${layout.item.id}-${dateKey(day)}`"
                class="calendar-event"
                :data-calendar-event-id="layout.item.id"
                :class="{
                  selected: selectedItemId === layout.item.id,
                  completed: layout.item.todoStatus === 'completed',
                  locked: !canDragCalendarItem(layout.item),
                }"
                :style="getEventLayoutStyle(layout)"
                type="button"
                :draggable="canDragCalendarItem(layout.item)"
                @click.stop="emit('select', layout.item.id)"
                @dragstart="handleEventDragStart(layout.item, $event)"
                @dragend="handleDragEnd"
              >
                <span class="event-time">
                  {{ formatEventLayoutTime(layout) }}
                </span>
                <strong v-if="layout.item.title.trim()">{{ layout.item.title }}</strong>
                <span class="event-meta">
                  {{ getItemCategory(layout.item)?.name ?? typeLabel(layout.item) }}
                </span>
                <i
                  v-if="canDragCalendarItem(layout.item) && layout.startsHere"
                  class="event-resize-handle top"
                  aria-hidden="true"
                  @pointerdown.stop.prevent="startResize(layout.item, layout, 'top', $event)"
                ></i>
                <i
                  v-if="canDragCalendarItem(layout.item) && layout.endsHere"
                  class="event-resize-handle right"
                  aria-hidden="true"
                  @pointerdown.stop.prevent="startResize(layout.item, layout, 'right', $event)"
                ></i>
                <i
                  v-if="canDragCalendarItem(layout.item) && layout.endsHere"
                  class="event-resize-handle bottom"
                  aria-hidden="true"
                  @pointerdown.stop.prevent="startResize(layout.item, layout, 'bottom', $event)"
                ></i>
                <i
                  v-if="canDragCalendarItem(layout.item) && layout.startsHere"
                  class="event-resize-handle left"
                  aria-hidden="true"
                  @pointerdown.stop.prevent="startResize(layout.item, layout, 'left', $event)"
                ></i>
              </button>
            </div>
          </div>
        </div>
        <footer ref="calendarLegend" class="calendar-legend">
          <span><i class="todo-dot"></i>待办</span>
          <span><i class="note-dot"></i>笔记</span>
          <span><i class="completed-dot"></i>已完成</span>
          <span class="drag-tip"><DragOutlined /> 拖动卡片调整日程</span>
        </footer>
      </div>

      <section
        v-if="viewMode !== 'month'"
        ref="unscheduledPool"
        class="unscheduled-pool"
        :class="{ collapsed: isPoolCollapsed, dragging: isPoolDragging }"
        :style="poolPositionStyle"
      >
        <header>
          <div class="pool-drag-handle" @pointerdown="startPoolDrag">
            <span>待安排</span><b>{{ unscheduledItems.length }}</b>
          </div>
          <button
            type="button"
            class="pool-toggle-button"
            :aria-expanded="!isPoolCollapsed"
            aria-label="展开或收起待安排面板"
            @click="togglePoolCollapsed"
          >
            <DownOutlined
              class="pool-toggle-icon"
              :class="{ expanded: !isPoolCollapsed }"
            />
          </button>
        </header>
        <Transition name="pool-content">
          <div v-if="!isPoolCollapsed" class="pool-content">
            <div v-subtle-scrollbar class="pool-list dw-scrollable">
              <button
                v-for="item in unscheduledItems"
                :key="item.id"
                class="pool-item"
                type="button"
                draggable="true"
                :style="getEventColorStyle(item)"
                @click="emit('select', item.id)"
                @dragstart="handleEventDragStart(item, $event)"
                @dragend="handleDragEnd"
              >
                <i class="pool-color-dot"></i>
                <span>{{ displayTitle(item) }}</span>
                <DragOutlined />
              </button>
              <p v-if="!unscheduledItems.length" class="pool-empty">待办都已安排</p>
            </div>
            <Button type="text" class="pool-create" @click="emit('create')">
              <PlusOutlined /> 新建待办
            </Button>
          </div>
        </Transition>
      </section>
    </main>

    <CalendarDetailPane
      :item="selectedItem"
      :categories="categories"
      :tags="tags"
      :save-state="saveState"
      :agenda-items="agendaItems"
      :agenda-date="agendaDate"
      @close="emit('clearSelection')"
      @select="handleAgendaItemSelect"
      @update="emit('update', $event)"
      @schedule="handleDetailSchedule"
      @archive="emit('archive')"
      @remove="emit('remove')"
      @reminder-created="emit('reminderCreated')"
    />
  </section>
</template>

<script setup lang="ts">
/** 日历工作区：提供月周日视图、拖拽排期、跨天分段、四边调整与详情联动。 */
import {
  AppstoreOutlined,
  CalendarOutlined,
  DownOutlined,
  DragOutlined,
  FilterOutlined,
  LeftOutlined,
  MoreOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
} from '@antdv-next/icons'
import { Button, Input, Popover, Segmented, Select } from 'antdv-next'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type CSSProperties,
} from 'vue'
import type {
  Category,
  ItemDetail,
  ItemSummary,
  Tag as ItemTag,
  UpdateItemInput,
} from '@shared/items'
import type { SaveState } from '@/composables/useItemAutoSave'
import CalendarDetailPane from './CalendarDetailPane.vue'
import CalendarDragGuide from './CalendarDragGuide.vue'

type CalendarViewMode = 'month' | 'week' | 'day'
type ResizeEdge = 'top' | 'right' | 'bottom' | 'left'
interface EventLayout {
  item: ItemSummary
  day: Date
  segmentStart: Date
  segmentEnd: Date
  startsHere: boolean
  endsHere: boolean
  top: number
  height: number
  column: number
  columns: number
}
interface DragPayload { itemId: string; durationMinutes: number }
interface ResizePreview {
  itemId: string
  startAt: number
  endAt: number
}
interface PoolBounds {
  minLeft: number
  maxLeft: number
  minTop: number
  maxTop: number
}

const props = defineProps<{
  items: ItemSummary[]
  categories: Category[]
  tags: ItemTag[]
  selectedItem: ItemDetail | undefined
  selectedItemId: string
  saveState: SaveState
}>()
const emit = defineEmits<{
  select: [itemId: string]
  clearSelection: []
  create: []
  update: [patch: UpdateItemInput]
  schedule: [itemId: string, startAt: string | null, endAt: string | null]
  archive: []
  remove: []
  reminderCreated: []
}>()

const START_HOUR = 0
const END_HOUR = 24
const HOUR_HEIGHT = 52
const SNAP_MINUTES = 30
const today = ref(new Date())
const anchorDate = ref(startOfLocalDay(today.value))
const viewMode = ref<CalendarViewMode>('week')
const searchKeyword = ref('')
const categoryFilter = ref('all')
const isPoolCollapsed = ref(false)
const isPoolDragging = ref(false)
const calendarMain = ref<HTMLElement>()
const timelineView = ref<HTMLElement>()
const calendarLegend = ref<HTMLElement>()
const timelineScroller = ref<HTMLElement>()
const unscheduledPool = ref<HTMLElement>()
const poolPosition = ref<{ left: number; top: number }>()
const hoverSlot = ref<{ dayIndex: number; top: number; label: string }>()
const resizePreview = ref<ResizePreview>()
let resizeCleanup: (() => void) | undefined
let poolDragCleanup: (() => void) | undefined
let poolTransitionTimer: ReturnType<typeof setTimeout> | undefined
let clockTimer: ReturnType<typeof setInterval> | undefined
let resizePreviewTimer: ReturnType<typeof setTimeout> | undefined

const weekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const viewOptions = [
  { label: '月', value: 'month' },
  { label: '周', value: 'week' },
  { label: '日', value: 'day' },
]
const categoryOptions = computed(() => [
  { label: '全部分类', value: 'all' },
  ...props.categories.map((category) => ({ label: category.name, value: category.id })),
])
const visibleMonthCategories = computed(() =>
  props.categories.filter((category) =>
    scheduledItems.value.some((item) => item.categoryId === category.id),
  ).slice(0, 6),
)
const filteredItems = computed(() => {
  const keyword = searchKeyword.value.trim().toLocaleLowerCase()
  return props.items.filter((item) => {
    if (categoryFilter.value !== 'all' && item.categoryId !== categoryFilter.value) return false
    if (!keyword) return true
    return `${item.title} ${item.contentPreview}`.toLocaleLowerCase().includes(keyword)
  })
})
const scheduledItems = computed(() =>
  filteredItems.value.filter((item) => item.scheduledStartAt && item.scheduledEndAt),
)
const unscheduledItems = computed(() =>
  filteredItems.value.filter(
    (item) => item.type === 'todo' && item.todoStatus !== 'completed' && !item.scheduledStartAt,
  ),
)
const agendaItems = computed(() => getDayEvents(agendaDate.value))
const agendaDate = computed(() => {
  const selectedStartAt = props.selectedItem?.scheduledStartAt
  return selectedStartAt ? startOfLocalDay(new Date(selectedStartAt)) : anchorDate.value
})
const visibleDays = computed(() => {
  if (viewMode.value === 'day') return [startOfLocalDay(anchorDate.value)]
  const monday = startOfWeek(anchorDate.value)
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
})
const hourLabels = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index)
const timelineHeightStyle = { height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }
const timelineGridStyle = computed(() => ({
  gridTemplateColumns: `74px repeat(${visibleDays.value.length}, minmax(0, 1fr))`,
}))
const poolPositionStyle = computed<CSSProperties>(() => poolPosition.value
  ? {
    left: `${poolPosition.value.left}px`,
    top: `${poolPosition.value.top}px`,
    bottom: 'auto',
  }
  : {})
const monthDays = computed(() => {
  const monthStart = new Date(anchorDate.value.getFullYear(), anchorDate.value.getMonth(), 1)
  const gridStart = startOfWeek(monthStart)
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index)
    return {
      key: dateKey(date),
      date,
      inCurrentMonth: date.getMonth() === anchorDate.value.getMonth(),
      isToday: isSameCalendarDay(date, today.value),
    }
  })
})
const periodLabel = computed(() => {
  if (viewMode.value === 'month') {
    return `${anchorDate.value.getFullYear()}年${anchorDate.value.getMonth() + 1}月`
  }
  if (viewMode.value === 'day') return formatChineseDate(anchorDate.value)
  const [start, end] = [visibleDays.value[0], visibleDays.value.at(-1)]
  if (!start || !end) return ''
  return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 - ${
    end.getMonth() + 1
  }月${end.getDate()}日（第${getIsoWeekNumber(start)}周）`
})
const currentTimeTop = computed(() => {
  const minutes = today.value.getHours() * 60 + today.value.getMinutes()
  if (minutes < START_HOUR * 60 || minutes > END_HOUR * 60) return null
  return ((minutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
})

watch(viewMode, async () => {
  resizeCleanup?.()
  clearResizePreview()
  poolDragCleanup?.()
  await nextTick()
  scrollToWorkingHours()
  clampPoolToBounds()
})

watch(
  () => {
    const preview = resizePreview.value
    const item = preview && props.items.find((candidate) => candidate.id === preview.itemId)
    return item ? `${item.scheduledStartAt}|${item.scheduledEndAt}` : ''
  },
  (savedRange) => {
    const preview = resizePreview.value
    const previewRange = preview
      ? `${toIsoString(preview.startAt)}|${toIsoString(preview.endAt)}`
      : ''
    if (preview && savedRange === previewRange) {
      clearResizePreview()
    }
  },
)

onMounted(() => {
  scrollToWorkingHours()
  clockTimer = setInterval(() => {
    today.value = new Date()
  }, 30_000)
  window.addEventListener('resize', clampPoolToBounds)
})
onBeforeUnmount(() => {
  resizeCleanup?.()
  poolDragCleanup?.()
  if (poolTransitionTimer) clearTimeout(poolTransitionTimer)
  if (resizePreviewTimer) clearTimeout(resizePreviewTimer)
  if (clockTimer) clearInterval(clockTimer)
  window.removeEventListener('resize', clampPoolToBounds)
})

function scrollToWorkingHours() {
  if (viewMode.value !== 'month' && timelineScroller.value) {
    timelineScroller.value.scrollTop = HOUR_HEIGHT * 8
  }
}

function togglePoolCollapsed() {
  isPoolCollapsed.value = !isPoolCollapsed.value
  void nextTick().then(() => {
    clampPoolToBounds()
    if (poolTransitionTimer) clearTimeout(poolTransitionTimer)
    poolTransitionTimer = setTimeout(clampPoolToBounds, 240)
  })
}

/** 将待安排面板约束在时间区域内，避免遮挡工具栏、详情栏和底部图例。 */
function getPoolBounds(): PoolBounds | undefined {
  const main = calendarMain.value
  const timeline = timelineView.value
  const pool = unscheduledPool.value
  if (!main || !timeline || !pool) return undefined
  const mainRect = main.getBoundingClientRect()
  const timelineRect = timeline.getBoundingClientRect()
  const poolRect = pool.getBoundingClientRect()
  const legendTop = calendarLegend.value?.getBoundingClientRect().top ?? timelineRect.bottom
  const minLeft = timelineRect.left - mainRect.left
  const minTop = timelineRect.top - mainRect.top
  return {
    minLeft,
    minTop,
    maxLeft: Math.max(minLeft, timelineRect.right - mainRect.left - poolRect.width),
    maxTop: Math.max(minTop, legendTop - mainRect.top - poolRect.height),
  }
}

function clampPoolPosition(left: number, top: number, bounds = getPoolBounds()) {
  if (!bounds) return { left, top }
  return {
    left: Math.min(bounds.maxLeft, Math.max(bounds.minLeft, left)),
    top: Math.min(bounds.maxTop, Math.max(bounds.minTop, top)),
  }
}

function clampPoolToBounds() {
  const main = calendarMain.value
  const pool = unscheduledPool.value
  if (!main || !pool || !poolPosition.value) return
  poolPosition.value = clampPoolPosition(poolPosition.value.left, poolPosition.value.top)
}

function startPoolDrag(event: PointerEvent) {
  if (event.button !== 0) return
  const main = calendarMain.value
  const pool = unscheduledPool.value
  const bounds = getPoolBounds()
  if (!main || !pool || !bounds) return
  const dragHandle = event.currentTarget as HTMLElement
  const pointerId = event.pointerId
  const mainRect = main.getBoundingClientRect()
  const poolRect = pool.getBoundingClientRect()
  const startLeft = poolRect.left - mainRect.left
  const startTop = poolRect.top - mainRect.top
  const startX = event.clientX
  const startY = event.clientY
  let hasMoved = false
  let hasFinished = false

  function handleMove(moveEvent: PointerEvent) {
    if (moveEvent.pointerId !== pointerId) return
    const offsetX = moveEvent.clientX - startX
    const offsetY = moveEvent.clientY - startY
    if (!hasMoved && Math.hypot(offsetX, offsetY) < 4) return
    hasMoved = true
    isPoolDragging.value = true
    poolPosition.value = clampPoolPosition(startLeft + offsetX, startTop + offsetY, bounds)
  }

  function cleanup() {
    if (hasFinished) return
    hasFinished = true
    dragHandle.removeEventListener('pointermove', handleMove)
    dragHandle.removeEventListener('pointerup', handleEnd)
    dragHandle.removeEventListener('pointercancel', handleEnd)
    dragHandle.removeEventListener('lostpointercapture', handleEnd)
    window.removeEventListener('blur', handleEnd)
    if (dragHandle.hasPointerCapture(pointerId)) dragHandle.releasePointerCapture(pointerId)
    isPoolDragging.value = false
    if (poolDragCleanup === cleanup) poolDragCleanup = undefined
  }

  function handleEnd() {
    cleanup()
  }

  poolDragCleanup?.()
  poolDragCleanup = cleanup
  dragHandle.setPointerCapture(pointerId)
  dragHandle.addEventListener('pointermove', handleMove)
  dragHandle.addEventListener('pointerup', handleEnd)
  dragHandle.addEventListener('pointercancel', handleEnd)
  dragHandle.addEventListener('lostpointercapture', handleEnd)
  window.addEventListener('blur', handleEnd)
}

function displayTitle(item: Pick<ItemSummary, 'title'>) {
  return item.title.trim() || '无标题事项'
}

function focusFirstSearchResult() {
  const firstResult = filteredItems.value[0]
  if (firstResult) emit('select', firstResult.id)
}

function typeLabel(item: Pick<ItemSummary, 'type' | 'todoStatus'>) {
  if (item.type === 'note') return '笔记'
  return item.todoStatus === 'completed' ? '已完成' : '待办'
}

async function handleAgendaItemSelect(itemId: string) {
  emit('select', itemId)
  if (viewMode.value === 'month') return
  const targetItem = scheduledItems.value.find((item) => item.id === itemId)
  if (!targetItem?.scheduledStartAt) return
  const startAt = new Date(targetItem.scheduledStartAt)
  anchorDate.value = startOfLocalDay(startAt)
  await nextTick()
  const startMinutes = startAt.getHours() * 60 + startAt.getMinutes()
  const targetTop = ((startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
  const scroller = timelineScroller.value
  scroller?.scrollTo({
    top: Math.max(0, targetTop - Math.min(HOUR_HEIGHT * 2, (scroller.clientHeight ?? 0) / 4)),
    behavior: 'smooth',
  })
  const targetEvent = Array.from(
    scroller?.querySelectorAll<HTMLElement>('[data-calendar-event-id]') ?? [],
  ).find((element) => element.dataset.calendarEventId === itemId)
  targetEvent?.focus({ preventScroll: true })
}

function getItemCategory(item: Pick<ItemSummary, 'categoryId'>) {
  return props.categories.find((category) => category.id === item.categoryId)
}

function getEventColorStyle(item: Pick<ItemSummary, 'categoryId' | 'type'>): CSSProperties {
  const fallback = item.type === 'todo' ? '#3978f6' : '#8a66dc'
  return { '--event-color': getItemCategory(item)?.color ?? fallback } as CSSProperties
}

function getEventLayoutStyle(layout: EventLayout): CSSProperties {
  const gap = 4
  return {
    ...getEventColorStyle(layout.item),
    top: `${layout.top}px`,
    height: `${layout.height}px`,
    left: `calc(${(layout.column / layout.columns) * 100}% + ${gap}px)`,
    width: `calc(${100 / layout.columns}% - ${gap * 2}px)`,
  }
}

function getItemScheduleRange(
  item: Pick<ItemSummary, 'id' | 'scheduledStartAt' | 'scheduledEndAt'>,
) {
  const preview = resizePreview.value?.itemId === item.id ? resizePreview.value : undefined
  const startAt = preview?.startAt ?? new Date(item.scheduledStartAt ?? '').getTime()
  const endAt = preview?.endAt ?? new Date(item.scheduledEndAt ?? '').getTime()
  if (!Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt <= startAt) return undefined
  return { startAt: new Date(startAt), endAt: new Date(endAt) }
}

function canDragCalendarItem(item: Pick<ItemSummary, 'scheduledStartAt'>) {
  return !item.scheduledStartAt
    || new Date(item.scheduledStartAt).getTime() >= today.value.getTime()
}

function getDayEvents(day: Date) {
  const dayStart = startOfLocalDay(day).getTime()
  const dayEnd = nextMidnight(day).getTime()
  return scheduledItems.value
    .filter((item) => {
      const range = getItemScheduleRange(item)
      return Boolean(
        range && range.startAt.getTime() < dayEnd && range.endAt.getTime() > dayStart,
      )
    })
    .sort((left, right) => {
      const leftStart = getItemScheduleRange(left)?.startAt.getTime() ?? 0
      const rightStart = getItemScheduleRange(right)?.startAt.getTime() ?? 0
      return leftStart - rightStart
    })
}

/** 将跨天日程裁剪成当前自然日片段，避免卡片直接横跨不同日期的时间轴。 */
function getDayLayouts(day: Date): EventLayout[] {
  const layouts: EventLayout[] = []
  const columnEndMinutes: number[] = []
  const dayStart = startOfLocalDay(day)
  const dayEnd = nextMidnight(day)
  getDayEvents(day).forEach((item) => {
    const range = getItemScheduleRange(item)
    if (!range) return
    const segmentStart = new Date(Math.max(range.startAt.getTime(), dayStart.getTime()))
    const segmentEnd = new Date(Math.min(range.endAt.getTime(), dayEnd.getTime()))
    const startMinutes = (segmentStart.getTime() - dayStart.getTime()) / 60000
    const endMinutes = (segmentEnd.getTime() - dayStart.getTime()) / 60000
    let column = columnEndMinutes.findIndex((value) => value <= startMinutes)
    if (column < 0) column = columnEndMinutes.length
    columnEndMinutes[column] = endMinutes
    layouts.push({
      item,
      day: dayStart,
      segmentStart,
      segmentEnd,
      startsHere: segmentStart.getTime() === range.startAt.getTime(),
      endsHere: segmentEnd.getTime() === range.endAt.getTime(),
      top: Math.max(0, ((startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT),
      height: Math.max(34, ((endMinutes - startMinutes) / 60) * HOUR_HEIGHT),
      column,
      columns: 1,
    })
  })
  const columns = Math.max(1, columnEndMinutes.length)
  layouts.forEach((layout) => (layout.columns = columns))
  return layouts
}

function formatEventLayoutTime(layout: EventLayout) {
  const startLabel = layout.segmentStart.getTime() === layout.day.getTime()
    ? '00:00'
    : formatTime(layout.segmentStart.toISOString())
  const endLabel = layout.segmentEnd.getTime() === nextMidnight(layout.day).getTime()
    ? '24:00'
    : formatTime(layout.segmentEnd.toISOString())
  return `${startLabel}–${endLabel}`
}

function movePeriod(direction: number) {
  if (viewMode.value === 'month') {
    anchorDate.value = new Date(
      anchorDate.value.getFullYear(),
      anchorDate.value.getMonth() + direction,
      1,
    )
    return
  }
  anchorDate.value = addDays(anchorDate.value, direction * (viewMode.value === 'week' ? 7 : 1))
}

function getNextViewMode(): CalendarViewMode {
  const sequence: CalendarViewMode[] = ['month', 'week', 'day']
  const currentIndex = sequence.indexOf(viewMode.value)
  return sequence[(currentIndex + 1) % sequence.length] ?? 'week'
}

function goToday() {
  today.value = new Date()
  anchorDate.value = startOfLocalDay(today.value)
}

function openDay(day: Date) {
  anchorDate.value = startOfLocalDay(day)
  viewMode.value = 'day'
  selectFirstAgendaItem(day)
}

function handleDayHeadingClick(day: Date) {
  anchorDate.value = startOfLocalDay(day)
  if (viewMode.value === 'week') viewMode.value = 'day'
  selectFirstAgendaItem(day)
}

function selectFirstAgendaItem(day: Date) {
  const firstAgendaItem = getDayEvents(day)[0]
  if (firstAgendaItem) emit('select', firstAgendaItem.id)
}

function handleEventDragStart(item: ItemSummary, event: DragEvent) {
  if (!canDragCalendarItem(item)) {
    event.preventDefault()
    return
  }
  const range = getItemScheduleRange(item)
  const durationMinutes = range
    ? Math.max(30, Math.round((range.endAt.getTime() - range.startAt.getTime()) / 60000))
    : 60
  const payload: DragPayload = { itemId: item.id, durationMinutes }
  event.dataTransfer?.setData('application/x-desktop-calendar-item', JSON.stringify(payload))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function handleGridDragOver(dayIndex: number, event: DragEvent) {
  const target = event.currentTarget as HTMLElement
  const minutes = getMinutesFromPointer(target, event.clientY)
  const day = visibleDays.value[dayIndex]
  if (!day || withMinutes(day, minutes).getTime() < today.value.getTime()) {
    hoverSlot.value = undefined
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none'
    return
  }
  hoverSlot.value = {
    dayIndex,
    top: ((minutes - START_HOUR * 60) / 60) * HOUR_HEIGHT,
    label: formatMinutes(minutes),
  }
}

function handleGridDragLeave(dayIndex: number, event: DragEvent) {
  const related = event.relatedTarget as Node | null
  if (
    !(event.currentTarget as HTMLElement).contains(related)
    && hoverSlot.value?.dayIndex === dayIndex
  ) {
    hoverSlot.value = undefined
  }
}

function handleGridDrop(day: Date, event: DragEvent) {
  const raw = event.dataTransfer?.getData('application/x-desktop-calendar-item')
  hoverSlot.value = undefined
  if (!raw) return
  const payload = parseDragPayload(raw)
  if (!payload) return
  const minutes = getMinutesFromPointer(event.currentTarget as HTMLElement, event.clientY)
  const startAt = withMinutes(day, minutes)
  if (startAt.getTime() < today.value.getTime()) return
  const endAt = new Date(startAt.getTime() + payload.durationMinutes * 60000)
  emit('schedule', payload.itemId, startAt.toISOString(), endAt.toISOString())
}

function parseDragPayload(raw: string): DragPayload | undefined {
  try {
    const parsed = JSON.parse(raw) as Partial<DragPayload>
    if (typeof parsed.itemId !== 'string' || typeof parsed.durationMinutes !== 'number') {
      return undefined
    }
    return { itemId: parsed.itemId, durationMinutes: parsed.durationMinutes }
  } catch {
    return undefined
  }
}

function handleDragEnd() {
  hoverSlot.value = undefined
}

function handleDetailSchedule(itemId: string, startAt: string | null, endAt: string | null) {
  emit('schedule', itemId, startAt, endAt)
}

/** 上下边框调整时刻，左右边框按自然日调整日期。 */
function startResize(
  item: ItemSummary,
  layout: EventLayout,
  edge: ResizeEdge,
  event: PointerEvent,
) {
  if (!canDragCalendarItem(item)) return
  const range = getItemScheduleRange(item)
  if (!range) return

  resizeCleanup?.()
  clearResizePreview()
  const initialX = event.clientX
  const initialY = event.clientY
  const initialStart = range.startAt.getTime()
  const initialEnd = range.endAt.getTime()
  const dayWidth = (event.currentTarget as HTMLElement)
    .closest<HTMLElement>('.timeline-day-column')
    ?.getBoundingClientRect().width ?? 1

  const getNextPreview = (pointerEvent: PointerEvent): ResizePreview => {
    const minimumDuration = SNAP_MINUTES * 60000
    if (edge === 'left' || edge === 'right') {
      const dayDelta = Math.round((pointerEvent.clientX - initialX) / dayWidth)
      if (edge === 'left') {
        const nextStart = Math.max(
          today.value.getTime(),
          Math.min(initialEnd - minimumDuration, addDays(range.startAt, dayDelta).getTime()),
        )
        return { itemId: item.id, startAt: nextStart, endAt: initialEnd }
      }
      const nextEnd = Math.max(
        initialStart + minimumDuration,
        addDays(range.endAt, dayDelta).getTime(),
      )
      return { itemId: item.id, startAt: initialStart, endAt: nextEnd }
    }

    const deltaMinutes = Math.round(
      ((pointerEvent.clientY - initialY) / HOUR_HEIGHT) * 60 / SNAP_MINUTES,
    ) * SNAP_MINUTES
    if (edge === 'top') {
      const minimumStart = Math.max(today.value.getTime(), layout.day.getTime())
      const maximumStart = Math.min(
        nextMidnight(layout.day).getTime() - minimumDuration,
        initialEnd - minimumDuration,
      )
      const nextStart = Math.max(
        minimumStart,
        Math.min(maximumStart, initialStart + deltaMinutes * 60000),
      )
      return { itemId: item.id, startAt: nextStart, endAt: initialEnd }
    }

    const minimumEnd = Math.max(
      initialStart + minimumDuration,
      layout.day.getTime() + minimumDuration,
    )
    const maximumEnd = nextMidnight(layout.day).getTime()
    const nextEnd = Math.min(
      maximumEnd,
      Math.max(minimumEnd, initialEnd + deltaMinutes * 60000),
    )
    return { itemId: item.id, startAt: initialStart, endAt: nextEnd }
  }

  const handleMove = (moveEvent: PointerEvent) => {
    resizePreview.value = getNextPreview(moveEvent)
  }
  const handleUp = (upEvent: PointerEvent) => {
    const preview = getNextPreview(upEvent)
    resizePreview.value = preview
    cleanup()
    retainResizePreview(preview)
    emit('schedule', item.id, toIsoString(preview.startAt), toIsoString(preview.endAt))
  }
  const handleCancel = () => {
    cleanup()
    clearResizePreview()
  }
  const cleanup = () => {
    window.removeEventListener('pointermove', handleMove)
    window.removeEventListener('pointerup', handleUp)
    window.removeEventListener('pointercancel', handleCancel)
    window.removeEventListener('blur', handleCancel)
    resizeCleanup = undefined
  }
  resizeCleanup = cleanup
  window.addEventListener('pointermove', handleMove)
  window.addEventListener('pointerup', handleUp)
  window.addEventListener('pointercancel', handleCancel)
  window.addEventListener('blur', handleCancel)
}

function retainResizePreview(preview: ResizePreview) {
  if (resizePreviewTimer) clearTimeout(resizePreviewTimer)
  resizePreviewTimer = setTimeout(() => {
    if (resizePreview.value === preview) resizePreview.value = undefined
    resizePreviewTimer = undefined
  }, 3000)
}

function clearResizePreview() {
  if (resizePreviewTimer) clearTimeout(resizePreviewTimer)
  resizePreviewTimer = undefined
  resizePreview.value = undefined
}

function toIsoString(timestamp: number) {
  return new Date(timestamp).toISOString()
}

function getMinutesFromPointer(target: HTMLElement, clientY: number) {
  const rawMinutes = START_HOUR * 60
    + ((clientY - target.getBoundingClientRect().top) / HOUR_HEIGHT) * 60
  const snapped = Math.round(rawMinutes / SNAP_MINUTES) * SNAP_MINUTES
  return Math.min(END_HOUR * 60 - SNAP_MINUTES, Math.max(START_HOUR * 60, snapped))
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function startOfWeek(date: Date) {
  const result = startOfLocalDay(date)
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7))
  return result
}

function addDays(date: Date, amount: number) {
  const result = new Date(date)
  result.setDate(result.getDate() + amount)
  return result
}

function withMinutes(date: Date, minutes: number) {
  const result = startOfLocalDay(date)
  result.setMinutes(minutes)
  return result
}

function nextMidnight(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
}

function isSameCalendarDay(left: Date, right: Date) {
  return dateKey(left) === dateKey(right)
}

function isBeforeCalendarDay(left: Date, right: Date) {
  return startOfLocalDay(left).getTime() < startOfLocalDay(right).getTime()
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function weekdayLabel(date: Date) {
  return weekdayLabels[(date.getDay() + 6) % 7]
}

function formatChineseDate(date: Date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekdayLabel(date)}`
}

function getIsoWeekNumber(date: Date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNumber = target.getUTCDay() || 7
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber)
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1))
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

function formatMinutes(minutes: number) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const remainder = String(minutes % 60).padStart(2, '0')
  return `${hours}:${remainder}`
}

function formatTime(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return formatMinutes(date.getHours() * 60 + date.getMinutes())
}

</script>

<style scoped lang="scss">
.calendar-workspace {
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: minmax(0, 1fr) 360px;
  overflow: hidden;
  background: var(--dw-color-surface);
}

.calendar-main {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border-right: 1px solid var(--dw-color-border);
  container-type: inline-size;
}

.calendar-toolbar {
  flex: 0 0 auto;
  padding: 22px 24px 16px;
  border-bottom: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface);
}

.calendar-heading-row,
.calendar-controls,
.date-navigation,
.calendar-action-controls {
  display: flex;
  align-items: center;
}

.calendar-heading-row,
.calendar-controls {
  justify-content: space-between;
}

.calendar-heading-row h1 {
  margin: 0;
  font-size: 28px;
  line-height: 1.2;
}

.calendar-search {
  width: min(306px, 40%);
}

.calendar-controls {
  gap: 10px;
  margin-top: 20px;
}

.date-navigation {
  min-width: 0;
  flex: 1 1 auto;
  gap: 6px;
}

.calendar-action-controls {
  flex: 0 0 auto;
  gap: 6px;
}

.date-navigation strong {
  margin-left: 2px;
  color: var(--dw-color-text);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.period-icon {
  margin-left: 6px;
  color: var(--dw-color-text-secondary);
}

.date-navigation > :deep(.ant-btn),
.calendar-action-controls > :deep(.ant-btn) {
  height: 32px;
  padding-inline: 12px;
  border-color: var(--dw-color-border);
  border-radius: 7px;
  box-shadow: none;
  font-size: 13px;
}

.date-navigation > :deep(.navigation-arrow) {
  width: 30px;
  padding-inline: 0;
}

.calendar-action-controls > :deep(.more-action) {
  width: 34px;
  padding-inline: 0;
}

.calendar-mode-row {
  width: 286px;
  margin: 14px auto 0;
}

.calendar-mode-row :deep(.ant-segmented) {
  background: color-mix(in srgb, var(--dw-color-primary) 4%, var(--dw-color-fill));
}

.calendar-mode-row :deep(.ant-segmented-item-selected) {
  color: var(--dw-color-on-accent);
  background: var(--dw-color-primary);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--dw-color-primary) 24%, transparent);
}

.calendar-mode-row :deep(.ant-segmented-item-label) {
  min-width: 70px;
  padding-inline: 18px;
  text-align: center;
}

.filter-popover {
  display: grid;
  width: 190px;
  gap: 10px;
  padding: 3px;
}

.filter-popover strong {
  font-size: 12px;
}

.filter-popover :deep(.ant-select) {
  width: 100%;
}

.timeline-view,
.month-view {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
}

.timeline-header,
.timeline-grid {
  display: grid;
  width: 100%;
  min-width: 0;
}

.timeline-header {
  flex: 0 0 48px;
  border-bottom: 1px solid var(--dw-color-border);
}

.timeline-header-spacer {
  background: var(--dw-color-surface);
}

.timeline-day-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 5px;
  overflow: hidden;
  padding-inline: 2px;
  border: 0;
  border-left: 1px solid var(--dw-color-border-secondary);
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface);
}

.timeline-day-heading strong {
  color: var(--dw-color-text);
  font-size: 12px;
}

.timeline-day-heading > span,
.timeline-day-heading > strong {
  flex: 0 0 auto;
  white-space: nowrap;
}

.timeline-day-heading.today span,
.timeline-day-heading.today strong {
  color: var(--dw-color-primary);
}

.timeline-day-heading.today strong {
  display: inline-flex;
  width: auto;
  min-width: 32px;
  height: 26px;
  align-items: center;
  justify-content: center;
  padding-inline: 6px;
  border-radius: 999px;
  color: var(--dw-color-on-accent);
  background: var(--dw-color-primary);
  box-sizing: border-box;
}

.timeline-scroll {
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  overflow: auto;
  background: var(--dw-color-surface);
}

.time-axis {
  position: relative;
  color: var(--dw-color-text-tertiary);
  background: var(--dw-color-surface);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.time-axis span {
  position: absolute;
  right: 12px;
  transform: translateY(-7px);
}

.time-axis span:first-child {
  transform: translateY(4px);
}

.timeline-day-column {
  position: relative;
  min-width: 0;
  border-left: 1px solid var(--dw-color-border-secondary);
  background-image: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 25px,
    var(--dw-color-border-secondary) 26px,
    transparent 27px,
    transparent 51px,
    var(--dw-color-border) 52px
  );
}

.timeline-day-column.is-drop-target {
  background-color: color-mix(in srgb, var(--dw-color-primary) 4%, transparent);
}

.elapsed-time-area {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: color-mix(in srgb, var(--dw-color-text-secondary) 6%, transparent);
  pointer-events: none;
}

.drop-slot {
  position: absolute;
  right: 4px;
  left: 4px;
  z-index: 4;
  display: grid;
  height: 36px;
  place-items: center;
  border: 1px dashed var(--dw-color-primary);
  border-radius: 7px;
  color: var(--dw-color-primary);
  background: color-mix(in srgb, var(--dw-color-primary) 8%, var(--dw-color-surface));
  font-size: 11px;
  pointer-events: none;
}

.current-time-line {
  position: absolute;
  right: 0;
  left: 0;
  z-index: 3;
  border-top: 1px solid var(--dw-color-error);
  pointer-events: none;
}

.current-time-line i {
  position: absolute;
  top: -4px;
  left: -4px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dw-color-error);
}

.calendar-event {
  --event-color: var(--dw-color-primary);
  position: absolute;
  z-index: 2;
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  overflow: hidden;
  padding: 6px 7px 8px;
  border: 1px solid color-mix(in srgb, var(--event-color) 22%, var(--dw-color-border));
  border-left: 3px solid var(--event-color);
  border-radius: 7px;
  color: color-mix(in srgb, var(--event-color) 76%, var(--dw-color-text));
  background: color-mix(in srgb, var(--event-color) 10%, var(--dw-color-surface));
  box-shadow: 0 2px 7px color-mix(in srgb, var(--event-color) 7%, transparent);
  text-align: left;
  transition: box-shadow var(--dw-motion-fast) ease, transform var(--dw-motion-fast) ease;
}

.calendar-event:hover,
.calendar-event.selected {
  z-index: 5;
  box-shadow: 0 7px 18px color-mix(in srgb, var(--event-color) 20%, transparent);
  transform: translateY(-1px);
}

.calendar-event.selected {
  outline: 2px solid color-mix(in srgb, var(--event-color) 42%, transparent);
  outline-offset: 1px;
}

.calendar-event.completed {
  opacity: 0.58;
}

.calendar-event.locked {
  cursor: default;
}

.event-time,
.event-meta {
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
}

.calendar-event strong {
  width: 100%;
  overflow: hidden;
  color: inherit;
  font-size: 12px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-meta {
  opacity: 0.75;
}

.event-resize-handle {
  position: absolute;
  z-index: 3;
}

.event-resize-handle.top,
.event-resize-handle.bottom {
  right: 6px;
  left: 6px;
  height: 7px;
  cursor: ns-resize;
}

.event-resize-handle.top {
  top: 0;
}

.event-resize-handle.bottom {
  bottom: 0;
}

.event-resize-handle.left,
.event-resize-handle.right {
  top: 6px;
  bottom: 6px;
  width: 7px;
  cursor: ew-resize;
}

.event-resize-handle.left {
  left: 0;
}

.event-resize-handle.right {
  right: 0;
}

.calendar-event:hover .event-resize-handle::after {
  position: absolute;
  border-radius: 2px;
  background: color-mix(in srgb, var(--event-color) 58%, transparent);
  content: '';
}

.calendar-event:hover .event-resize-handle.top::after,
.calendar-event:hover .event-resize-handle.bottom::after {
  top: 2px;
  left: 50%;
  width: 18px;
  height: 2px;
  transform: translateX(-50%);
}

.calendar-event:hover .event-resize-handle.left::after,
.calendar-event:hover .event-resize-handle.right::after {
  top: 50%;
  left: 2px;
  width: 2px;
  height: 18px;
  transform: translateY(-50%);
}

.calendar-legend {
  display: flex;
  flex: 0 0 46px;
  align-items: center;
  gap: 18px;
  padding: 0 24px;
  border-top: 1px solid var(--dw-color-border);
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.calendar-legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.calendar-legend i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.todo-dot { background: var(--dw-color-primary); }
.note-dot { background: #8a66dc; }
.completed-dot { background: var(--dw-color-success); }
.drag-tip { margin-left: auto; }

.month-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  flex: 0 0 44px;
  align-items: center;
  border-bottom: 1px solid var(--dw-color-border);
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  text-align: center;
}

.month-grid {
  display: grid;
  min-height: 0;
  flex: 1 1 auto;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  grid-template-rows: repeat(6, minmax(0, 1fr));
  overflow: hidden;
}

.month-legend {
  display: flex;
  min-height: 46px;
  flex: 0 0 46px;
  align-items: center;
  justify-content: center;
  gap: 16px;
  overflow: hidden;
  padding: 0 18px;
  border-top: 1px solid var(--dw-color-border);
  color: var(--dw-color-text-secondary);
  font-size: 10px;
}

.month-legend span {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.month-legend i {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
}

.month-day {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 10px 8px;
  overflow: hidden;
  border: 0;
  border-right: 1px solid var(--dw-color-border-secondary);
  border-bottom: 1px solid var(--dw-color-border-secondary);
  color: var(--dw-color-text);
  background: var(--dw-color-surface);
  text-align: center;
}

.month-day:hover,
.month-day.selected {
  background: var(--dw-color-selected);
}

.month-day.muted { color: var(--dw-color-text-disabled); }

.month-day-number {
  display: grid;
  width: 25px;
  height: 25px;
  place-items: center;
  border-radius: 50%;
  font-size: 13px;
}

.month-day.today .month-day-number {
  color: var(--dw-color-on-accent);
  background: var(--dw-color-primary);
}

.month-event-dots {
  display: flex;
  min-height: 8px;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.month-event-dot {
  --event-color: var(--dw-color-primary);
  width: 5px;
  height: 5px;
  flex: 0 0 5px;
  border-radius: 50%;
  background: var(--event-color);
}

.month-event-dots small {
  color: var(--dw-color-text-tertiary);
  font-size: 8px;
}

.unscheduled-pool {
  position: absolute;
  bottom: 58px;
  left: 18px;
  z-index: 8;
  display: flex;
  width: 204px;
  max-height: 300px;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--dw-color-border);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dw-color-surface) 94%, transparent);
  box-shadow: var(--dw-shadow);
  backdrop-filter: blur(16px);
  transition:
    width 180ms ease,
    max-height 220ms ease;
}

.unscheduled-pool.collapsed {
  width: 132px;
  max-height: 42px;
}

.unscheduled-pool.dragging {
  box-shadow: 0 10px 28px color-mix(in srgb, var(--dw-color-text) 18%, transparent);
  transition: none;
}

.unscheduled-pool header {
  display: flex;
  width: 100%;
  height: 42px;
  align-items: center;
  padding: 0 7px 0 12px;
}

.pool-drag-handle {
  display: flex;
  min-width: 0;
  height: 100%;
  flex: 1 1 auto;
  align-items: center;
  gap: 7px;
  color: var(--dw-color-text);
  cursor: move;
  touch-action: none;
  user-select: none;
}

.pool-toggle-button {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.unscheduled-pool header b {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.pool-toggle-icon {
  width: 22px;
  height: 22px;
  padding: 6px;
  border-radius: 50%;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-fill);
  box-sizing: border-box;
  transform: rotate(180deg);
  transition:
    color var(--dw-motion-fast) ease,
    background var(--dw-motion-fast) ease,
    transform 180ms ease;
}

.pool-toggle-button:hover .pool-toggle-icon {
  color: var(--dw-color-primary);
  background: var(--dw-color-primary-soft);
}

.pool-toggle-icon.expanded {
  transform: rotate(0deg);
}

.pool-content {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  overflow: hidden;
}

.pool-content-enter-active,
.pool-content-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.pool-content-enter-from,
.pool-content-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.pool-list {
  display: grid;
  min-height: 0;
  flex: 1 1 auto;
  gap: 6px;
  padding: 0 9px 7px;
  overflow-y: auto;
}

.pool-item {
  --event-color: var(--dw-color-primary);
  display: flex;
  min-width: 0;
  height: 35px;
  align-items: center;
  gap: 8px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: color-mix(in srgb, var(--event-color) 76%, var(--dw-color-text));
  background: color-mix(in srgb, var(--event-color) 6%, var(--dw-color-surface));
  font-size: 11px;
  text-align: left;
}

.pool-item:hover {
  border-color: color-mix(in srgb, var(--event-color) 22%, var(--dw-color-border));
}

.pool-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pool-item svg { flex: 0 0 auto; margin-left: auto; color: var(--dw-color-text-tertiary); }
.pool-color-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  background: var(--event-color);
}
.pool-empty {
  margin: 12px;
  color: var(--dw-color-text-tertiary);
  font-size: 11px;
  text-align: center;
}
.pool-create { justify-content: flex-start; margin: 0 8px 8px; color: var(--dw-color-primary); }

@container (max-width: 620px) {
  .timeline-day-heading {
    gap: 2px;
    padding-inline: 1px;
  }

  .timeline-day-heading > span,
  .timeline-day-heading > strong {
    font-size: 10px;
  }

  .timeline-day-heading.today strong {
    min-width: 0;
    height: 22px;
    padding-inline: 4px;
  }

  .month-weekdays {
    flex-basis: 38px;
    font-size: 11px;
  }

  .month-day {
    gap: 4px;
    padding: 6px 3px;
  }

  .month-day-number {
    width: 22px;
    height: 22px;
    font-size: 12px;
  }

  .month-legend {
    min-height: 38px;
    flex-basis: 38px;
    gap: 8px;
    padding-inline: 10px;
  }
}

@media (max-width: 1180px) {
  .calendar-workspace { grid-template-columns: minmax(0, 1fr) 320px; }
  .calendar-search { display: none; }
  .date-navigation strong { font-size: 13px; }
}
</style>
