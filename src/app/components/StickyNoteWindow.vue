<script setup lang="ts">
/**
 * 独立桌面便签窗口。
 * 同一条目只打开一个实例，编辑通过统一 ItemService 保存并同步到其他窗口。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Button, Input } from 'antdv-next'
import type { ItemDetail, UpdateItemInput } from '../../../shared/items'
import type {
  StickyWindowState,
  StickyWindowTheme,
} from '../../../shared/stickyWindows'

const itemId = new URLSearchParams(window.location.search).get('itemId') ?? ''
const item = ref<ItemDetail>()
const state = ref<StickyWindowState>()
const saveMessage = ref('已同步')
const pendingPatch = ref<UpdateItemInput>({})
let saveTimer: ReturnType<typeof setTimeout> | undefined
let isSaving = false
let removeItemChangedListener: (() => void) | undefined
let removeItemRemovedListener: (() => void) | undefined

const themeOptions: { value: StickyWindowTheme; label: string }[] = [
  { value: 'yellow', label: '浅黄' },
  { value: 'blue', label: '浅蓝' },
  { value: 'green', label: '浅绿' },
  { value: 'pink', label: '浅粉' },
  { value: 'white', label: '灰白' },
]
const themeClass = computed(() => `theme-${state.value?.theme ?? 'yellow'}`)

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
}) {
  if (!state.value) return
  state.value = await window.desktopWorkspace.sticky.updateState(itemId, { ...input })
}

function handleExternalChange(changedItem: ItemDetail) {
  if (changedItem.id !== itemId) return
  item.value = { ...changedItem, ...pendingPatch.value }
  saveMessage.value = Object.keys(pendingPatch.value).length
    ? '保存中…'
    : '已同步最新内容'
}

function handleExternalRemove(removedItemId: string) {
  if (removedItemId === itemId) {
    void window.desktopWorkspace.windows.closeSticky(itemId)
  }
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
  if (saveTimer) clearTimeout(saveTimer)
  if (Object.keys(pendingPatch.value).length) void persist()
  removeItemChangedListener?.()
  removeItemRemovedListener?.()
})
</script>

<template>
  <main :class="['sticky-window', themeClass]">
    <header class="drag-region">
      <span class="item-type">{{ item?.type === 'todo' ? '待办便签' : '笔记便签' }}</span>
      <div class="toolbar">
        <Button
          size="small"
          type="text"
          :class="{ active: state?.alwaysOnTop }"
          :aria-label="state?.alwaysOnTop ? '取消置顶' : '置顶便签'"
          @click="updateStickyState({ alwaysOnTop: !state?.alwaysOnTop })"
        >
          {{ state?.alwaysOnTop ? '已置顶' : '置顶' }}
        </Button>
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
        <Button size="small" type="text" aria-label="关闭便签" @click="handleClose">×</Button>
      </div>
    </header>

    <template v-if="item">
      <Input
        class="sticky-title"
        :value="item.title"
        variant="borderless"
        placeholder="无标题"
        @update:value="applyDraft({ title: $event })"
      />
      <Input.TextArea
        class="sticky-content"
        :value="item.content"
        :bordered="false"
        :auto-size="{ minRows: 4 }"
        placeholder="输入便签内容…"
        @update:value="applyDraft({ content: $event })"
      />
      <footer>
        <span>{{ saveMessage }}</span>
        <span v-if="item.type === 'todo'">
          {{ item.todoStatus === 'completed' ? '已完成' : '待完成' }}
        </span>
      </footer>
    </template>
    <div v-else class="loading-state">正在加载便签…</div>
  </main>
</template>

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
</style>
