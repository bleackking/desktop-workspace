<template>
  <main class="capture-window">
    <header class="drag-region">
      <div>
        <strong>快速记录</strong>
        <span>输入 /todo 或 [] 可快速创建待办</span>
      </div>
      <button type="button" class="close-button" aria-label="隐藏快速记录" @click="handleHide">
        ×
      </button>
    </header>

    <Input.TextArea
      ref="inputRef"
      v-model:value="draft.content"
      class="capture-input"
      :bordered="false"
      :auto-size="{ minRows: 2, maxRows: 5 }"
      placeholder="记下一件事，或输入“明天下午三点提醒我开会”"
    />

    <section v-if="shouldShowSuggestion" class="reminder-suggestion">
      <div class="suggestion-heading">
        <strong>识别到提醒</strong>
        <span v-if="isParsing">正在解析…</span>
      </div>
      <p>{{ parseResult?.title || normalizedContent }}</p>
      <button
        v-if="!isEditingReminder"
        type="button"
        class="recognized-time"
        @click="isEditingReminder = true"
      >
        {{
          reminderDateTime ? new Date(reminderDateTime).toLocaleString('zh-CN') : '请选择提醒时间'
        }}
      </button>
      <input
        v-else
        v-model="reminderDateTime"
        class="datetime-input"
        type="datetime-local"
        aria-label="提醒时间"
      />
      <span v-for="warning in parseResult?.warnings" :key="warning" class="warning">
        {{ warning }}
      </span>
      <div class="suggestion-actions">
        <Button
          type="primary"
          size="small"
          :loading="isSaving"
          :disabled="!reminderDateTime"
          @click="handleSaveAsReminder"
        >
          作为提醒保存
        </Button>
        <Button size="small" @click="isEditingReminder = true">修改</Button>
        <Button size="small" type="text" @click="ignoredSuggestionContent = draft.content">
          忽略
        </Button>
      </div>
    </section>

    <section class="capture-options">
      <Select
        v-model:value="draft.type"
        size="small"
        :options="[
          { value: 'note', label: '笔记' },
          { value: 'todo', label: '待办' },
        ]"
      />
      <Select
        v-model:value="draft.categoryId"
        size="small"
        allow-clear
        placeholder="未分类"
        :options="categories.map((category) => ({ value: category.id, label: category.name }))"
      />
      <Select
        v-model:value="draft.tagIds"
        size="small"
        mode="multiple"
        :max-tag-count="1"
        placeholder="标签"
        :options="tags.map((tag) => ({ value: tag.id, label: tag.name }))"
      />
    </section>

    <footer>
      <span :class="{ error: errorMessage }">
        {{ errorMessage || feedbackMessage || saveShortcutHint }}
      </span>
      <Button
        type="primary"
        size="small"
        :loading="isSaving"
        :disabled="!normalizedContent"
        @click="handleSave"
      >
        保存
      </Button>
    </footer>
  </main>
</template>

<script setup lang="ts">
/**
 * 快速记录窗口。
 * 支持全键盘保存、草稿保留、Note/Todo 快速创建与提醒建议确认。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Button, Input, Select } from 'antdv-next'
import type { Category, ItemType } from '@shared/items'
import type { ReminderParseResult } from '@shared/reminders'
import type { QuickCaptureDraft } from '@shared/settings'

const inputRef = ref<{ focus: () => void }>()
const draft = reactive<QuickCaptureDraft>({
  content: '',
  type: 'note',
  categoryId: null,
  tagIds: [],
})
const categories = ref<Category[]>([])
const tags = ref<{ id: string; name: string }[]>([])
const parseResult = ref<ReminderParseResult>()
const ignoredSuggestionContent = ref('')
const reminderDateTime = ref('')
const isEditingReminder = ref(false)
const isParsing = ref(false)
const isSaving = ref(false)
const feedbackMessage = ref('')
const errorMessage = ref('')
const saveShortcutHint =
  window.desktopWorkspace.app.platform === 'macos'
    ? '⌘ + Enter 保存 · Esc 隐藏'
    : 'Ctrl + Enter 保存 · Esc 隐藏'
let parseTimer: ReturnType<typeof setTimeout> | undefined
let draftTimer: ReturnType<typeof setTimeout> | undefined
let removeCategoriesChangedListener: (() => void) | undefined

function syncCategories(categoryList: Category[]) {
  categories.value = categoryList
  if (draft.categoryId && !categoryList.some((category) => category.id === draft.categoryId)) {
    draft.categoryId = null
  }
}

const normalizedContent = computed(() => draft.content.replace(/^(?:\[\]|\/todo)\s*/i, '').trim())
const detectedType = computed<ItemType>(() =>
  /^(?:\[\]|\/todo)(?:\s|$)/i.test(draft.content) ? 'todo' : draft.type,
)
const shouldShowSuggestion = computed(
  () => Boolean(parseResult.value?.matched) && draft.content !== ignoredSuggestionContent.value,
)

function toLocalDateTime(value: string | undefined) {
  if (!value) return ''
  const date = new Date(value)
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000)
  return localTime.toISOString().slice(0, 16)
}

function toPlainDraft(): QuickCaptureDraft {
  // Electron 无法跨隔离上下文克隆 Vue Proxy，嵌套数组必须显式复制。
  return {
    content: draft.content,
    type: draft.type,
    categoryId: draft.categoryId,
    tagIds: [...draft.tagIds],
  }
}

function handleHide() {
  void window.desktopWorkspace.windows.hideQuickCapture()
}

function scheduleDraftSave() {
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = setTimeout(() => {
    void window.desktopWorkspace.quickCapture.saveDraft(toPlainDraft())
  }, 300)
}

function scheduleReminderParse(content: string) {
  if (parseTimer) clearTimeout(parseTimer)
  parseResult.value = undefined
  reminderDateTime.value = ''
  isEditingReminder.value = false
  if (!content.trim()) return

  parseTimer = setTimeout(async () => {
    isParsing.value = true
    try {
      const result = await window.desktopWorkspace.reminders.parse({
        text: content,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      parseResult.value = result
      reminderDateTime.value = toLocalDateTime(result.scheduledAt)
    } catch {
      parseResult.value = undefined
    } finally {
      isParsing.value = false
    }
  }, 350)
}

async function resetAfterSave(message: string) {
  feedbackMessage.value = message
  Object.assign(draft, {
    content: '',
    type: 'note',
    categoryId: null,
    tagIds: [],
  } satisfies QuickCaptureDraft)
  parseResult.value = undefined
  ignoredSuggestionContent.value = ''
  await window.desktopWorkspace.quickCapture.saveDraft(toPlainDraft())
  setTimeout(() => {
    feedbackMessage.value = ''
    handleHide()
  }, 500)
}

function createItem() {
  return window.desktopWorkspace.items.create({
    type: detectedType.value,
    content: normalizedContent.value,
    categoryId: draft.categoryId,
    tagIds: [...draft.tagIds],
  })
}

async function handleSave() {
  if (!normalizedContent.value || isSaving.value) return
  isSaving.value = true
  errorMessage.value = ''
  try {
    await createItem()
    await resetAfterSave(detectedType.value === 'todo' ? '待办已保存' : '笔记已保存')
  } catch {
    errorMessage.value = '保存失败，草稿已保留，请稍后重试。'
  } finally {
    isSaving.value = false
  }
}

async function handleSaveAsReminder() {
  if (!normalizedContent.value || !reminderDateTime.value || isSaving.value) return
  isSaving.value = true
  errorMessage.value = ''
  try {
    const item = await createItem()
    await window.desktopWorkspace.reminders.create({
      itemId: item.id,
      scheduledAt: new Date(reminderDateTime.value).toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      sourceText: draft.content,
      title: parseResult.value?.title || normalizedContent.value,
    })
    await resetAfterSave('提醒已创建')
  } catch {
    errorMessage.value = '提醒创建失败，当前内容已保留，请检查时间后重试。'
  } finally {
    isSaving.value = false
  }
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    handleHide()
    return
  }
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    void handleSave()
  }
}

function focusInput() {
  inputRef.value?.focus()
}

watch(draft, scheduleDraftSave, { deep: true })
watch(
  () => draft.content,
  (content) => {
    feedbackMessage.value = ''
    errorMessage.value = ''
    scheduleReminderParse(content)
  },
)

onMounted(async () => {
  const [storedDraft, categoryList, tagList] = await Promise.all([
    window.desktopWorkspace.quickCapture.getDraft(),
    window.desktopWorkspace.organization.listCategories(),
    window.desktopWorkspace.organization.listTags(),
  ])
  Object.assign(draft, storedDraft)
  syncCategories(categoryList)
  tags.value = tagList
  removeCategoriesChangedListener = window.desktopWorkspace.organization.onCategoriesChanged(syncCategories)
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('focus', focusInput)
  requestAnimationFrame(focusInput)
})

onBeforeUnmount(() => {
  removeCategoriesChangedListener?.()
  if (parseTimer) clearTimeout(parseTimer)
  if (draftTimer) clearTimeout(draftTimer)
  window.removeEventListener('keydown', handleWindowKeydown)
  window.removeEventListener('focus', focusInput)
})
</script>

<style scoped lang="scss">
.capture-window {
  display: flex;
  height: 100vh;
  flex-direction: column;
  padding: 14px 18px 16px;
  overflow: hidden;
  color: var(--dw-color-text);
  background: var(--dw-color-surface);
}

.drag-region {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  -webkit-app-region: drag;
}

.drag-region > div {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.drag-region strong {
  color: var(--dw-color-text);
  font-size: 14px;
}

.close-button {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  color: var(--dw-color-text-secondary);
  background: transparent;
  font-size: 20px;
  line-height: 1;
  -webkit-app-region: no-drag;
}

.close-button:hover {
  color: var(--dw-color-on-accent);
  background: var(--dw-color-error);
}

.capture-input {
  flex: 1;
  margin: 8px 0;
  color: var(--dw-color-text);
  font-size: 17px;
  line-height: 1.55;
}

.capture-input :deep(textarea) {
  resize: none;
}

.reminder-suggestion {
  display: grid;
  gap: 6px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid var(--dw-color-warning-border);
  border-radius: 8px;
  background: var(--dw-color-warning-soft);
}

.suggestion-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--dw-color-warning);
  font-size: 12px;
}

.reminder-suggestion p {
  margin: 0;
  color: var(--dw-color-text);
  font-size: 14px;
}

.recognized-time {
  width: fit-content;
  padding: 0;
  border: 0;
  color: var(--dw-color-info);
  background: transparent;
  font-size: 12px;
}

.datetime-input {
  width: fit-content;
  padding: 4px 7px;
  border: 1px solid var(--dw-color-warning-border);
  border-radius: 6px;
  background: var(--dw-color-surface-elevated);
}

.warning {
  color: var(--dw-color-warning);
  font-size: 11px;
}

.suggestion-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.capture-options {
  display: grid;
  grid-template-columns: 100px 140px minmax(160px, 1fr);
  gap: 8px;
  margin-bottom: 10px;
}

.capture-window footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.capture-window footer .error {
  color: var(--dw-color-error);
}
</style>
