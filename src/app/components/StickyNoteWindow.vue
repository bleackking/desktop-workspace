<template>
  <main :class="['sticky-window', themeClass, { minimal: state?.isMinimal }]">
    <header class="drag-region">
      <span v-if="!state?.isMinimal" class="item-type">
        {{ item?.type === 'todo' ? '待办便签' : '笔记便签' }}
      </span>
      <div class="toolbar">
        <Button
          v-if="!state?.isMinimal"
          size="small"
          type="text"
          :class="{ active: state?.alwaysOnTop }"
          :aria-label="state?.alwaysOnTop ? '取消置顶' : '置顶便签'"
          @click="updateStickyState({ alwaysOnTop: !state?.alwaysOnTop })"
        >
          {{ state?.alwaysOnTop ? '已置顶' : '置顶' }}
        </Button>
        <Button
          v-if="!state?.isMinimal"
          size="small"
          type="text"
          @pointerdown.stop
          aria-label="调整便签外观"
          @click="appearanceOpen = !appearanceOpen"
        >
          外观
        </Button>
        <Button size="small" type="text" @click="toggleMinimalMode">
          {{ state?.isMinimal ? '标准模式' : '极简' }}
        </Button>
        <Button size="small" type="text" aria-label="关闭便签" @click="handleClose">×</Button>
      </div>
      <div ref="appearancePanelRef" v-if="appearanceOpen && !state?.isMinimal" class="appearance-panel">
        <div>
          <span>颜色</span>
          <div class="theme-picker" aria-label="便签主题">
            <button
              v-for="theme in themeOptions"
              :key="theme.value"
              type="button"
              :class="[
                'theme-dot',
                `theme-dot-${theme.value}`,
                { active: state?.theme === theme.value },
              ]"
              :aria-label="theme.label"
              @click="updateStickyState({ theme: theme.value })"
            ></button>
          </div>
        </div>
        <div class="opacity-row">
          <span>透明度</span>
          <Slider
            :value="opacityPercent"
            :min="45"
            :max="100"
            :step="5"
            :tooltip="{ formatter: formatOpacityTooltip }"
            @change-complete="handleOpacityChange"
          />
          <strong>{{ opacityPercent }}%</strong>
        </div>
      </div>
    </header>

    <template v-if="item">
      <Input
        class="sticky-title"
        :value="item.title"
        variant="borderless"
        placeholder="无标题"
        @update:value="handleTitleChange"
      />
      <Input.TextArea
        v-subtle-scrollbar
        class="sticky-content"
        :value="item.content"
        :bordered="false"
        :auto-size="{ minRows: 4 }"
        :classes="{ textarea: 'dw-scrollable' }"
        placeholder="输入便签内容…"
        @update:value="handleContentChange"
      />
      <footer v-if="!state?.isMinimal">
        <span>{{ saveMessage }}</span>
        <span v-if="item.type === 'todo'">
          {{ item.todoStatus === 'completed' ? '已完成' : '待完成' }}
        </span>
      </footer>
    </template>
    <div v-else class="loading-state">正在加载便签…</div>
  </main>
</template>

<script setup lang="ts">
/**
 * 独立桌面便签窗口。
 * 同一条目只打开一个实例，编辑通过统一 ItemService 保存并同步到其他窗口。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Button, Input, Slider } from 'antdv-next'
import type { ItemDetail, UpdateItemInput } from '@shared/items'
import type { StickyWindowState, StickyWindowTheme } from '@shared/stickyWindows'

const windowParameters = new URLSearchParams(window.location.search)
const itemId = windowParameters.get('itemId') ?? ''
const item = ref<ItemDetail>()
const state = ref<StickyWindowState>()
const appearancePanelRef = ref<HTMLElement>()
const saveMessage = ref('已同步')
const pendingPatch = ref<UpdateItemInput>({})
let saveTimer: ReturnType<typeof setTimeout> | undefined
let isSaving = false
const appearanceOpen = ref(false)
let removeItemChangedListener: (() => void) | undefined
let removeItemRemovedListener: (() => void) | undefined

const themeOptions: { value: StickyWindowTheme; label: string }[] = [
  { value: 'yellow', label: '浅黄' },
  { value: 'blue', label: '浅蓝' },
  { value: 'green', label: '浅绿' },
  { value: 'pink', label: '浅粉' },
  { value: 'white', label: '灰白' },
]
function isStickyWindowTheme(value: string | null): value is StickyWindowTheme {
  return themeOptions.some((option) => option.value === value)
}

const requestedInitialTheme = windowParameters.get('stickyTheme')
const initialTheme: StickyWindowTheme = isStickyWindowTheme(requestedInitialTheme)
  ? requestedInitialTheme
  : 'yellow'
const themeClass = computed(() => `theme-${state.value?.theme ?? initialTheme}`)
const opacityPercent = computed(() => Math.round((state.value?.opacity ?? 1) * 100))

// 输入组件的事件值兼容 number 与 undefined，持久化模型统一保存为字符串。
function normalizeInputValue(value: string | number | undefined) {
  return String(value ?? '')
}

function handleTitleChange(value: string | number | undefined) {
  applyDraft({ title: normalizeInputValue(value) })
}

function handleContentChange(value: string | number | undefined) {
  applyDraft({ content: normalizeInputValue(value) })
}

function formatOpacityTooltip(value?: number) {
  return value === undefined ? null : `${value}%`
}

/** 点击便签其他区域时关闭外观面板，避免遮挡编辑内容。 */
function handleDocumentPointerDown(event: PointerEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (appearancePanelRef.value?.contains(target)) return
  appearanceOpen.value = false
}

function handleWindowBlur() {
  appearanceOpen.value = false
}

function applyDraft(patch: UpdateItemInput) {
  if (!item.value) return
  item.value = { ...item.value, ...patch }
  pendingPatch.value = { ...pendingPatch.value, ...patch }
  saveMessage.value = '保存中…'
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    void persist()
  }, 600)
}

async function persist() {
  if (!item.value || isSaving || !Object.keys(pendingPatch.value).length) return
  isSaving = true
  // Electron 无法跨隔离上下文克隆 Vue Proxy，提交前转换为普通对象。
  const patch = { ...pendingPatch.value }
  pendingPatch.value = {}
  try {
    item.value = await window.desktopWorkspace.items.update(itemId, patch)
    saveMessage.value = '已同步'
  } catch {
    pendingPatch.value = { ...patch, ...pendingPatch.value }
    saveMessage.value = '保存失败，将继续重试'
  } finally {
    isSaving = false
    if (Object.keys(pendingPatch.value).length) {
      saveTimer = setTimeout(() => {
        void persist()
      }, 800)
    }
  }
}

async function updateStickyState(input: {
  alwaysOnTop?: boolean
  theme?: StickyWindowTheme
  opacity?: number
  isMinimal?: boolean
}) {
  if (!state.value) return
  try {
    state.value = await window.desktopWorkspace.sticky.updateState(itemId, { ...input })
  } catch {
    saveMessage.value = '外观设置保存失败，请重试'
  }
}

function handleExternalChange(changedItem: ItemDetail) {
  if (changedItem.id !== itemId) return
  item.value = { ...changedItem, ...pendingPatch.value }
  saveMessage.value = Object.keys(pendingPatch.value).length ? '保存中…' : '已同步最新内容'
}

function handleExternalRemove(removedItemId: string) {
  if (removedItemId === itemId) {
    void window.desktopWorkspace.windows.closeSticky(itemId)
  }
}

function handleOpacityChange(value: number | number[]) {
  if (typeof value !== 'number') return
  void updateStickyState({ opacity: value / 100 })
}

function toggleMinimalMode() {
  appearanceOpen.value = false
  void updateStickyState({ isMinimal: !state.value?.isMinimal })
}

async function handleClose() {
  if (saveTimer) clearTimeout(saveTimer)
  while (isSaving) {
    await new Promise<void>((resolve) => setTimeout(resolve, 30))
  }
  await persist()
  if (Object.keys(pendingPatch.value).length) {
    saveMessage.value = '保存失败，请重试后关闭'
    return
  }
  await window.desktopWorkspace.windows.closeSticky(itemId)
}

onMounted(async () => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  window.addEventListener('blur', handleWindowBlur)
  if (!itemId) {
    window.close()
    return
  }
  const [storedItem, storedState] = await Promise.all([
    window.desktopWorkspace.items.get(itemId),
    window.desktopWorkspace.sticky.getState(itemId),
  ])
  if (!storedItem || storedItem.status === 'deleted') {
    await window.desktopWorkspace.windows.closeSticky(itemId)
    return
  }
  item.value = storedItem
  state.value = storedState
  removeItemChangedListener = window.desktopWorkspace.items.onChanged(handleExternalChange)
  removeItemRemovedListener = window.desktopWorkspace.items.onRemoved(handleExternalRemove)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  window.removeEventListener('blur', handleWindowBlur)
  if (saveTimer) clearTimeout(saveTimer)
  if (Object.keys(pendingPatch.value).length) void persist()
  removeItemChangedListener?.()
  removeItemRemovedListener?.()
})
</script>

<style scoped lang="scss">
.sticky-window {
  --sticky-background: #fff4bd;
  --sticky-border: #e6cf73;
  --sticky-text: #514515;
  --sticky-muted: #82743b;
  display: flex;
  height: 100vh;
  flex-direction: column;
  padding: 10px 12px 12px;
  overflow: hidden;
  border: 1px solid var(--sticky-border);
  color: var(--sticky-text);
  background: var(--sticky-background);
}

.theme-blue {
  --sticky-background: #dfeeff;
  --sticky-border: #9fc4eb;
  --sticky-text: #234b70;
  --sticky-muted: #547a9e;
}

.theme-green {
  --sticky-background: #dff4df;
  --sticky-border: #9dce9f;
  --sticky-text: #275a30;
  --sticky-muted: #5d8563;
}

.theme-pink {
  --sticky-background: #f9e3eb;
  --sticky-border: #dfafc0;
  --sticky-text: #6f344b;
  --sticky-muted: #976479;
}

.theme-white {
  --sticky-background: #f3f4f6;
  --sticky-border: #cfd4db;
  --sticky-text: #394351;
  --sticky-muted: #717b88;
}

.drag-region {
  position: relative;
  display: flex;
  min-height: 30px;
  align-items: center;
  justify-content: space-between;
  color: var(--sticky-muted);
  font-size: 11px;
  user-select: none;
  -webkit-app-region: drag;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 3px;
  opacity: 0;
  transition: opacity 120ms ease;
  -webkit-app-region: no-drag;
}

.sticky-window:hover .toolbar,
.toolbar:focus-within {
  opacity: 1;
}

.toolbar :deep(.ant-btn) {
  color: var(--sticky-muted);
}

.toolbar :deep(.ant-btn.active) {
  color: var(--sticky-text);
  font-weight: 650;
}

.theme-picker {
  display: flex;
  align-items: center;
  gap: 3px;
}

.theme-dot {
  width: 14px;
  height: 14px;
  padding: 0;
  border: 1px solid rgb(0 0 0 / 14%);
  border-radius: 50%;
}

.theme-dot.active {
  outline: 2px solid var(--sticky-text);
  outline-offset: 1px;
}

.theme-dot-yellow {
  background: #fff0a6;
}

.theme-dot-blue {
  background: #c6e1ff;
}

.theme-dot-green {
  background: #c9ebca;
}

.theme-dot-pink {
  background: #f2cad9;
}

.theme-dot-white {
  background: #e8eaed;
}

.sticky-title {
  padding: 10px 2px 6px;
  color: var(--sticky-text);
  background: transparent;
  font-size: 18px;
  font-weight: 700;
}

.sticky-content {
  flex: 1;
  min-height: 0;
  padding: 8px 2px;
  overflow-y: auto;
  color: var(--sticky-text);
  background: transparent;
  font-size: 15px;
  line-height: 1.6;
}

.sticky-content :deep(textarea) {
  color: inherit;
  background: transparent;
  resize: none;
}

.sticky-window footer {
  display: flex;
  justify-content: space-between;
  min-height: 18px;
  color: var(--sticky-muted);
  font-size: 10px;
}

.loading-state {
  display: grid;
  flex: 1;
  place-items: center;
  color: var(--sticky-muted);
  font-size: 12px;
}

.appearance-panel {
  position: absolute;
  z-index: 4;
  top: 32px;
  right: 0;
  display: grid;
  width: min(270px, calc(100vw - 24px));
  gap: 14px;
  padding: 14px;
  border: 1px solid var(--sticky-border);
  border-radius: 9px;
  color: var(--sticky-text);
  background: var(--sticky-background);
  box-shadow: 0 10px 24px rgb(35 50 75 / 18%);
  -webkit-app-region: no-drag;
}

.appearance-panel > div {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.appearance-panel > div > span {
  color: var(--sticky-muted);
  font-size: 11px;
}

.opacity-row {
  grid-template-columns: 58px minmax(80px, 1fr) 34px !important;
}

.opacity-row :deep(.ant-slider) {
  margin: 6px 4px;
}

.opacity-row strong {
  color: var(--sticky-muted);
  font-size: 10px;
  font-weight: 500;
  text-align: right;
}

.sticky-window.minimal {
  padding-top: 6px;
}

.minimal .drag-region {
  min-height: 24px;
  justify-content: flex-end;
}

.minimal .sticky-title {
  padding-top: 4px;
}
</style>
