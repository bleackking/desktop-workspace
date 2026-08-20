<template>
  <div class="workspace-shell" :class="{ 'has-theme-background': themeBackgroundUrl }">
    <div v-if="themeBackgroundUrl" class="workspace-background" :style="workspaceBackgroundStyle" />
    <CloseConfirmationModal />
    <UpdateDialog @install="handleInstallUpdate" />
    <DeleteItemConfirmationModal
      :item="pendingRemoveItem"
      @confirm="handleConfirmRemove"
      @cancel="pendingRemoveItem = undefined"
    />
    <PurgeItemConfirmationModal
      :item="pendingPurgeItem"
      @confirm="handleConfirmPurge"
      @cancel="pendingPurgeItem = undefined"
    />
    <AppTitleBar />
    <div
      ref="workspaceContent"
      class="workspace-content"
      :class="{ 'calendar-layout': activeView === 'calendar' }"
      :style="workspaceGridStyle"
    >
      <WorkspaceSidebar
        :active-view="activeView"
        :active-category-id="activeCategoryId"
        :categories="itemStore.categories"
        @change-view="handleViewChange"
        @change-category="handleCategoryChange"
        @manage-categories="handleOpenCategoryManager"
        @create="handleCreate"
      />
      <SettingsPanel v-if="activeView === 'settings'" ref="settingsPanel" />
      <CalendarWorkspace
        v-else-if="activeView === 'calendar'"
        :items="itemStore.items"
        :categories="itemStore.categories"
        :tags="itemStore.tags"
        :selected-item="itemStore.selectedItem"
        :selected-item-id="itemStore.selectedItemId"
        :save-state="selectedSaveState"
        @select="handleSelect"
        @clear-selection="itemStore.selectedItemId = ''"
        @create="handleCalendarCreate"
        @update="handleUpdate"
        @schedule="handleSchedule"
        @archive="handleArchive"
        @remove="handleRemove"
        @reminder-created="refreshTodayReminders"
      />
      <template v-else>
        <ItemListPane
          :items="itemStore.items"
          :reminders="todayReminders"
          :categories="itemStore.categories"
          :selected-item-id="itemStore.selectedItemId"
          :is-loading="itemStore.isLoading"
          :title="viewTitle"
          :active-view="activeView"
          :type-filter="listTypeFilter"
          :is-trash-view="activeView === 'trash'"
          @select="handleSelect"
          @complete="handleToggleComplete"
          @search="handleSearch"
          @change-type-filter="handleTypeFilterChange"
          @complete-reminder="handleCompleteReminder"
          @dismiss-reminder="handleDismissReminder"
          @snooze-reminder="handleSnoozeReminder"
        />
        <ItemEditorPane
          :item="itemStore.selectedItem"
          :categories="itemStore.categories"
          :tags="itemStore.tags"
          :save-state="selectedSaveState"
          @update="handleUpdate"
          @remove="handleRemove"
          @restore="handleRestore"
          @purge="handlePurge"
          @open-sticky="handleOpenSticky"
          @create-tag="handleCreateTag"
          @manage-categories="handleOpenCategoryManager"
          @reminder-created="refreshTodayReminders"
        />
      </template>
      <div
        class="panel-resize-handle"
        :class="{ 'is-active': activeResizeTarget === 'sidebar' }"
        :style="sidebarResizeHandleStyle"
        role="separator"
        aria-label="调整左侧导航宽度"
        aria-orientation="vertical"
        :aria-valuemin="SIDEBAR_MIN_WIDTH"
        :aria-valuemax="sidebarMaxWidth"
        :aria-valuenow="sidebarWidth"
        tabindex="0"
        @pointerdown="startPanelResize('sidebar', $event)"
        @keydown="handlePanelResizeKeydown('sidebar', $event)"
      />
      <div
        v-if="activeView !== 'settings' && activeView !== 'calendar'"
        class="panel-resize-handle"
        :class="{ 'is-active': activeResizeTarget === 'list' }"
        :style="listResizeHandleStyle"
        role="separator"
        aria-label="调整条目列表宽度"
        aria-orientation="vertical"
        :aria-valuemin="LIST_MIN_WIDTH"
        :aria-valuemax="listMaxWidth"
        :aria-valuenow="listWidth"
        tabindex="0"
        @pointerdown="startPanelResize('list', $event)"
        @keydown="handlePanelResizeKeydown('list', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Desktop Workspace 主页面。
 * 负责协调导航查询、条目选择、多窗口同步与独立自动保存队列。
 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
} from 'vue'
import type { ApplicationMenuAction } from '@shared/ipc'
import type { Category, ItemDetail, ItemQuery, ItemSummary, UpdateItemInput } from '@shared/items'
import type { ReminderAgendaEntry } from '@shared/reminders'
import { useItemAutoSave } from '@/composables/useItemAutoSave'
import { useApplicationStore } from '@/stores/application'
import { useItemStore } from '@/stores/items'
import AppTitleBar from './components/AppTitleBar.vue'
import CalendarWorkspace from './components/CalendarWorkspace.vue'
import CloseConfirmationModal from './components/CloseConfirmationModal.vue'
import DeleteItemConfirmationModal from './components/DeleteItemConfirmationModal.vue'
import PurgeItemConfirmationModal from './components/PurgeItemConfirmationModal.vue'
import UpdateDialog from './components/UpdateDialog.vue'
import ItemEditorPane from './components/ItemEditorPane.vue'
import ItemListPane, { type ListTypeFilter } from './components/ItemListPane.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import WorkspaceSidebar, { type WorkspaceView } from './components/WorkspaceSidebar.vue'

type SettingsPanelExpose = {
  requestLeave: () => Promise<boolean>
  openGroup: (group: 'desktop-pet') => void
}
type ResizeTarget = 'sidebar' | 'list'

const SIDEBAR_MIN_WIDTH = 180
const SIDEBAR_MAX_WIDTH = 360
const LIST_MIN_WIDTH = 280
const LIST_MAX_WIDTH = 560
const EDITOR_MIN_WIDTH = 360
const PANEL_RESIZE_KEYBOARD_STEP = 12

const applicationStore = useApplicationStore()
const itemStore = useItemStore()
const themeBackgroundUrl = computed(() => applicationStore.themeBackgroundUrl)
const workspaceBackgroundStyle = computed(() => ({
  backgroundImage: `url("${themeBackgroundUrl.value}")`,
}))
const activeView = ref<WorkspaceView>('today')
const settingsPanel = ref<SettingsPanelExpose>()
const activeCategoryId = ref('')
const searchKeyword = ref('')
const listTypeFilter = ref<ListTypeFilter>('all')
const todayReminders = ref<ReminderAgendaEntry[]>([])
const pendingRemoveItem = ref<ItemDetail>()
const pendingPurgeItem = ref<ItemDetail>()
const workspaceContent = ref<HTMLElement>()
const workspaceWidth = ref(0)
const sidebarWidth = ref(216)
const listWidth = ref(320)
const activeResizeTarget = ref<ResizeTarget>()
const sidebarMaxWidth = computed(() =>
  Math.max(
    SIDEBAR_MIN_WIDTH,
    Math.min(
      SIDEBAR_MAX_WIDTH,
      workspaceWidth.value - listWidth.value - EDITOR_MIN_WIDTH,
    ),
  ),
)
const listMaxWidth = computed(() =>
  Math.max(
    LIST_MIN_WIDTH,
    Math.min(LIST_MAX_WIDTH, workspaceWidth.value - sidebarWidth.value - EDITOR_MIN_WIDTH),
  ),
)
const workspaceGridStyle = computed<CSSProperties>(() => ({
  gridTemplateColumns:
    activeView.value === 'calendar'
      ? `${sidebarWidth.value}px minmax(0, 1fr)`
      : `${sidebarWidth.value}px ${listWidth.value}px minmax(0, 1fr)`,
}))
const sidebarResizeHandleStyle = computed<CSSProperties>(() => ({
  left: `${sidebarWidth.value}px`,
}))
const listResizeHandleStyle = computed<CSSProperties>(() => ({
  left: `${sidebarWidth.value + listWidth.value}px`,
}))
const viewTitle = computed(
  () =>
    ({
      today: '今天',
      calendar: '日历',
      all: '全部',
      recent: '最近',
      favorite: '收藏',
      archive: '归档',
      trash: '回收站',
      settings: '设置',
    })[activeView.value],
)
let removeItemChangedListener: (() => void) | undefined
let removeItemRemovedListener: (() => void) | undefined
let removeDataRestoredListener: (() => void) | undefined
let removeMenuActionListener: (() => void) | undefined
let removeCategoriesChangedListener: (() => void) | undefined
let removeRemindersChangedListener: (() => void) | undefined
let workspaceResizeObserver: ResizeObserver | undefined
let hasInitializedPanelWidths = false
let resizeStartX = 0
let resizeStartWidth = 0

const autoSave = useItemAutoSave({
  getItem: (itemId) => itemStore.itemCache[itemId],
  applyDraft: (itemId, patch) => itemStore.applyDraft(itemId, patch),
  replaceSaved: (item) => itemStore.replaceSaved(item),
})
const selectedSaveState = computed(() =>
  itemStore.selectedItemId ? (autoSave.saveStates[itemStore.selectedItemId] ?? 'idle') : 'idle',
)

function clampWidth(width: number, minWidth: number, maxWidth: number) {
  return Math.min(Math.max(width, minWidth), maxWidth)
}

function setPanelWidth(target: ResizeTarget, width: number) {
  if (target === 'sidebar') {
    sidebarWidth.value = clampWidth(width, SIDEBAR_MIN_WIDTH, sidebarMaxWidth.value)
    return
  }

  listWidth.value = clampWidth(width, LIST_MIN_WIDTH, listMaxWidth.value)
}

function constrainPanelWidths() {
  setPanelWidth('sidebar', sidebarWidth.value)
  setPanelWidth('list', listWidth.value)
}

function updateWorkspaceWidth(width: number) {
  workspaceWidth.value = width
  if (!hasInitializedPanelWidths) {
    // 首次进入时沿用原有响应式比例，开始拖拽后再保持用户调整的像素宽度。
    sidebarWidth.value = clampWidth(width * 0.15, 216, 232)
    listWidth.value = clampWidth(width * 0.23, 320, 360)
    hasInitializedPanelWidths = true
  }
  constrainPanelWidths()
}

function handlePanelResize(event: PointerEvent) {
  if (!activeResizeTarget.value) return
  setPanelWidth(activeResizeTarget.value, resizeStartWidth + event.clientX - resizeStartX)
}

function stopPanelResize() {
  activeResizeTarget.value = undefined
  document.documentElement.classList.remove('dw-panel-resizing')
  window.removeEventListener('pointermove', handlePanelResize)
  window.removeEventListener('pointerup', stopPanelResize)
  window.removeEventListener('pointercancel', stopPanelResize)
}

function startPanelResize(target: ResizeTarget, event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  activeResizeTarget.value = target
  resizeStartX = event.clientX
  resizeStartWidth = target === 'sidebar' ? sidebarWidth.value : listWidth.value
  document.documentElement.classList.add('dw-panel-resizing')
  window.addEventListener('pointermove', handlePanelResize)
  window.addEventListener('pointerup', stopPanelResize)
  window.addEventListener('pointercancel', stopPanelResize)
}

function handlePanelResizeKeydown(target: ResizeTarget, event: KeyboardEvent) {
  const currentWidth = target === 'sidebar' ? sidebarWidth.value : listWidth.value
  const minWidth = target === 'sidebar' ? SIDEBAR_MIN_WIDTH : LIST_MIN_WIDTH
  const maxWidth = target === 'sidebar' ? sidebarMaxWidth.value : listMaxWidth.value
  let nextWidth: number

  if (event.key === 'ArrowLeft') nextWidth = currentWidth - PANEL_RESIZE_KEYBOARD_STEP
  else if (event.key === 'ArrowRight') nextWidth = currentWidth + PANEL_RESIZE_KEYBOARD_STEP
  else if (event.key === 'Home') nextWidth = minWidth
  else if (event.key === 'End') nextWidth = maxWidth
  else return

  event.preventDefault()
  setPanelWidth(target, nextWidth)
}

function buildQuery(): ItemQuery {
  const query: ItemQuery = { search: searchKeyword.value || undefined }
  if (activeView.value === 'calendar') query.limit = 500
  if (activeView.value === 'archive') query.status = 'archived'
  if (activeView.value === 'trash') query.status = 'deleted'
  if (activeView.value === 'favorite') query.favoriteOnly = true
  if (activeCategoryId.value) query.categoryId = activeCategoryId.value
  if (listTypeFilter.value === 'note') query.type = 'note'
  if (listTypeFilter.value === 'todo') {
    query.type = 'todo'
    query.todoStatus = 'pending'
  }
  if (listTypeFilter.value === 'completed') {
    query.type = 'todo'
    query.todoStatus = 'completed'
  }
  return query
}

function getTodayRange() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { startAt: start.toISOString(), endAt: end.toISOString() }
}

async function refreshTodayReminders() {
  if (activeView.value !== 'today') {
    todayReminders.value = []
    return
  }
  todayReminders.value = await window.desktopWorkspace.reminders.listAgenda(getTodayRange())
}

async function refreshItems() {
  await itemStore.load(buildQuery())
  await refreshTodayReminders()
  if (!itemStore.selectedItemId && itemStore.items[0]) {
    await itemStore.select(itemStore.items[0].id)
  }
}

async function handleViewChange(view: WorkspaceView) {
  if (activeView.value === 'settings' && view !== 'settings') {
    const canLeave = (await settingsPanel.value?.requestLeave()) ?? true
    if (!canLeave) return false
  }

  activeView.value = view
  activeCategoryId.value = ''
  listTypeFilter.value = 'all'
  if (view !== 'settings') await refreshItems()
  return true
}

async function handleTypeFilterChange(filter: ListTypeFilter) {
  listTypeFilter.value = filter
  await refreshItems()
}

async function handleApplicationMenuAction(action: ApplicationMenuAction) {
  if (action === 'show-settings') {
    await handleViewChange('settings')
    return
  }
  if (action === 'show-desktop-pet-settings') {
    const changed = await handleViewChange('settings')
    if (changed) {
      await nextTick()
      settingsPanel.value?.openGroup('desktop-pet')
    }
    return
  }
  if (action === 'show-today') {
    await handleViewChange('today')
    return
  }

  const changed = await handleViewChange('all')
  if (changed) await handleCreate()
}

async function handleOpenCategoryManager() {
  await window.desktopWorkspace.windows.openCategoryManager()
}

function handleCategoriesChanged(categories: Category[]) {
  itemStore.setCategories(categories)
  if (
    activeCategoryId.value &&
    !categories.some((category) => category.id === activeCategoryId.value)
  ) {
    activeCategoryId.value = ''
    void refreshItems()
  }
}
async function handleCategoryChange(categoryId: string) {
  if (activeView.value === 'settings') {
    const canLeave = (await settingsPanel.value?.requestLeave()) ?? true
    if (!canLeave) return
  }

  activeCategoryId.value = categoryId
  activeView.value = 'all'
  listTypeFilter.value = 'all'
  await refreshItems()
}

async function handleSearch(keyword: string) {
  searchKeyword.value = keyword
  await refreshItems()
}

async function handleCreate() {
  if (activeView.value === 'calendar') {
    await handleCalendarCreate()
    return
  }
  if (activeView.value === 'trash' || activeView.value === 'settings') {
    const changed = await handleViewChange('all')
    if (!changed) return
  }
  await itemStore.create({ type: 'note' })
}

async function handleCalendarCreate() {
  const item = await itemStore.create({
    type: 'todo',
  })
  if (item) await itemStore.load(buildQuery())
}

async function handleSchedule(itemId: string, startAt: string | null, endAt: string | null) {
  try {
    const item = await itemStore.ensureCached(itemId)
    if (!item) throw new Error('日程不存在')
    autoSave.schedule(itemId, {
      scheduledStartAt: startAt,
      scheduledEndAt: endAt,
    }, 0)
    await autoSave.flush(itemId)
    await itemStore.load(buildQuery())
  } catch {
    itemStore.errorMessage = '日程调整失败，请检查时间后重试。'
  }
}

async function handleSelect(itemId: string) {
  await itemStore.select(itemId)
}

function handleUpdate(patch: UpdateItemInput) {
  if (!itemStore.selectedItem || itemStore.selectedItem.status === 'deleted') return

  if ('categoryId' in patch || 'tagIds' in patch) {
    autoSave.scheduleMetadata(itemStore.selectedItem.id, patch)
    return
  }

  autoSave.schedule(itemStore.selectedItem.id, patch)
}

async function handleToggleComplete(item: ItemSummary) {
  if (activeView.value === 'trash') return
  await itemStore.select(item.id)
  if (itemStore.selectedItem) {
    autoSave.schedule(item.id, {
      todoStatus: item.todoStatus === 'completed' ? 'pending' : 'completed',
    })
  }
}

async function handleCreateTag(name: string) {
  const tag = await window.desktopWorkspace.organization.createTag({ name })
  await itemStore.refreshTags()
  if (itemStore.selectedItem) {
    autoSave.scheduleMetadata(itemStore.selectedItem.id, {
      tagIds: [...itemStore.selectedItem.tags.map((itemTag) => itemTag.id), tag.id],
    })
  }
}

async function handleCompleteReminder(instanceId: string) {
  await window.desktopWorkspace.reminders.complete(instanceId)
  await refreshTodayReminders()
}

async function handleDismissReminder(instanceId: string) {
  await window.desktopWorkspace.reminders.dismiss(instanceId)
  await refreshTodayReminders()
}

async function handleSnoozeReminder(instanceId: string) {
  await window.desktopWorkspace.reminders.snooze(instanceId, 10)
  await refreshTodayReminders()
}

async function handleOpenSticky() {
  const item = itemStore.selectedItem
  if (!item || item.status === 'deleted') return
  await autoSave.flush(item.id)
  await window.desktopWorkspace.windows.openSticky(item.id)
}

async function handleInstallUpdate() {
  // 安装前提交所有待保存内容，避免自动重启打断防抖保存队列。
  await autoSave.flushAll()
  await window.desktopWorkspace.app.installUpdate()
}

function handleRemove() {
  pendingRemoveItem.value = itemStore.selectedItem
}

async function handleArchive() {
  const item = itemStore.selectedItem
  if (!item || item.status !== 'active') return
  autoSave.schedule(item.id, { status: 'archived' }, 0)
  await autoSave.flush(item.id)
  await itemStore.load(buildQuery())
}

function handlePurge() {
  pendingPurgeItem.value = itemStore.selectedItem
}

async function handleConfirmRemove() {
  const item = pendingRemoveItem.value
  if (!item) return

  pendingRemoveItem.value = undefined
  await itemStore.remove(item.id)
  await refreshItems()
}

async function handleConfirmPurge() {
  const item = pendingPurgeItem.value
  if (!item) return

  pendingPurgeItem.value = undefined
  await itemStore.purge(item.id)
  await refreshItems()
}

async function handleRestore() {
  const item = itemStore.selectedItem
  if (!item || item.status !== 'deleted') return

  const restored = await itemStore.restore(item.id)
  await handleViewChange('all')
  await itemStore.select(restored.id)
}

function handleExternalItemChange(item: ItemDetail) {
  autoSave.syncExternal(item)
}

async function handleExternalItemRemove(itemId: string) {
  // 回收站视图需重新拉取，以便收录其他窗口刚移入的条目，并移除已彻底删除的条目。
  if (activeView.value === 'trash') {
    await refreshItems()
    return
  }
  itemStore.applyRemoved(itemId)
}

async function reloadRestoredData() {
  autoSave.reset()
  itemStore.resetAfterRestore()
  await itemStore.initialize(buildQuery())
  await refreshTodayReminders()
  if (itemStore.items[0]) await itemStore.select(itemStore.items[0].id)
}

onMounted(async () => {
  if (workspaceContent.value) {
    workspaceResizeObserver = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? workspaceContent.value?.clientWidth ?? 0
      updateWorkspaceWidth(width)
    })
    workspaceResizeObserver.observe(workspaceContent.value)
  }
  removeItemChangedListener = window.desktopWorkspace.items.onChanged(handleExternalItemChange)
  removeItemRemovedListener = window.desktopWorkspace.items.onRemoved((itemId) => {
    void handleExternalItemRemove(itemId)
  })
  removeDataRestoredListener = window.desktopWorkspace.app.onDataRestored(() => {
    void reloadRestoredData()
  })
  removeMenuActionListener = window.desktopWorkspace.app.onMenuAction((action) => {
    void handleApplicationMenuAction(action)
  })
  removeCategoriesChangedListener =
    window.desktopWorkspace.organization.onCategoriesChanged(handleCategoriesChanged)
  // 提醒在通知浮窗或其他窗口被处理后，同步刷新“今日提醒”的状态。
  removeRemindersChangedListener = window.desktopWorkspace.reminders.onAgendaChanged(() => {
    void refreshTodayReminders()
  })
  await itemStore.initialize(buildQuery())
  await refreshTodayReminders()
  if (itemStore.items[0]) await itemStore.select(itemStore.items[0].id)
})

onBeforeUnmount(() => {
  stopPanelResize()
  workspaceResizeObserver?.disconnect()
  autoSave.dispose()
  removeItemChangedListener?.()
  removeItemRemovedListener?.()
  removeDataRestoredListener?.()
  removeMenuActionListener?.()
  removeCategoriesChangedListener?.()
  removeRemindersChangedListener?.()
})
</script>

<style scoped lang="scss">
.workspace-shell {
  position: relative;
  isolation: isolate;
  display: grid;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  grid-template-rows: 56px minmax(0, 1fr);
  background: var(--dw-color-canvas);
}

.workspace-background {
  position: absolute;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
  filter: none;
  opacity: 1;
  pointer-events: none;
}

.workspace-shell > :not(.workspace-background) {
  position: relative;
  z-index: 1;
}

/* 标题栏通栏在上，侧栏分割线从标题栏下方开始，避免顶到窗口最上沿。 */
.workspace-content {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.workspace-content.calendar-layout > :deep(.calendar-workspace) {
  grid-column: 2;
}

.panel-resize-handle {
  position: absolute;
  z-index: 5;
  top: 0;
  bottom: 0;
  width: 8px;
  border: 0;
  background: transparent;
  cursor: col-resize;
  touch-action: none;
  transform: translateX(-50%);

  &::after {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 2px;
    background: var(--dw-color-primary);
    content: '';
    opacity: 0;
    transform: translateX(-50%);
    transition: opacity var(--dw-motion-fast) ease;
  }

  &:hover::after,
  &:focus-visible::after,
  &.is-active::after {
    opacity: 1;
  }

  &:focus-visible {
    outline: none;
  }
}

:global(html.dw-panel-resizing),
:global(html.dw-panel-resizing *) {
  cursor: col-resize !important;
  user-select: none !important;
}
</style>
