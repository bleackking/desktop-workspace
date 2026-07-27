<template>
  <aside class="editor-pane">
    <div v-if="item" v-subtle-scrollbar class="editor-content dw-scrollable">
      <header class="editor-toolbar">
        <Button
          class="status-pill"
          :class="saveState"
          type="text"
          size="small"
          :auto-insert-space="false"
          @click="saveState === 'failed' && emit('retry')"
        >
          <span class="status-dot" aria-hidden="true"></span>
          {{ saveText }}
        </Button>
        <div class="toolbar-actions">
          <Button
            class="toolbar-button"
            type="text"
            size="small"
            aria-label="导出 Markdown"
            @click="exportCurrentMarkdown"
          >
            <DownloadOutlined />
            <span>导出</span>
          </Button>
          <Button
            class="toolbar-button"
            type="text"
            size="small"
            aria-label="打开桌面便签"
            @click="emit('openSticky')"
          >
            <PushpinOutlined />
            <span>便签</span>
          </Button>
          <Button
            :class="['toolbar-icon-button', { active: item.isFavorite }]"
            type="text"
            size="small"
            :aria-label="item.isFavorite ? '取消收藏' : '收藏'"
            :title="item.isFavorite ? '取消收藏' : '收藏'"
            @click="emit('update', { isFavorite: !item.isFavorite })"
          >
            <StarFilled v-if="item.isFavorite" />
            <StarOutlined v-else />
          </Button>
          <Button
            class="toolbar-icon-button"
            type="text"
            size="small"
            :aria-label="item.status === 'archived' ? '取消归档' : '归档'"
            :title="item.status === 'archived' ? '取消归档' : '归档'"
            @click="
              emit('update', {
                status: item.status === 'archived' ? 'active' : 'archived',
              })
            "
          >
            <InboxOutlined />
          </Button>
          <Button
            class="toolbar-button delete-button"
            danger
            type="text"
            size="small"
            aria-label="删除"
            @click="emit('remove')"
          >
            <DeleteOutlined />
            <span>删除</span>
          </Button>
        </div>
      </header>
      <Input
        class="editor-title"
        :value="item.title"
        variant="underlined"
        placeholder="无标题"
        aria-label="条目标题"
        @update:value="emit('update', { title: $event })"
      />
      <div class="type-row">
        <label>类型</label>
        <Select
          :value="item.type"
          :options="[
            { value: 'note', label: '笔记' },
            { value: 'todo', label: '待办' },
          ]"
          @change="emit('update', { type: $event as ItemDetail['type'] })"
        />
      </div>
      <section class="content-card">
        <div class="content-toolbar">
          <Segmented
            v-model:value="editorMode"
            size="small"
            :options="[
              { label: '编辑', value: 'edit' },
              { label: '预览', value: 'preview' },
            ]"
          />
          <span v-if="exportMessage" class="export-message">{{ exportMessage }}</span>
        </div>
        <Input.TextArea
          v-if="editorMode === 'edit'"
          class="editor-textarea"
          :value="item.content"
          variant="borderless"
          :auto-size="{ minRows: 12 }"
          placeholder="输入内容，支持基础 Markdown 格式…"
          aria-label="条目正文"
          @update:value="handleContentChange"
        />
        <article
          v-else
          class="markdown-preview"
          aria-label="Markdown 预览"
          @click="handleMarkdownLink"
          v-html="renderedContent"
        ></article>
      </section>
      <section class="properties">
        <header class="properties-heading">
          <div>
            <h2>整理信息</h2>
            <p>通过分类与标签，让记录更容易查找和归档。</p>
          </div>
          <TagsOutlined aria-hidden="true" />
        </header>
        <div class="properties-grid">
          <div class="property">
            <label>分类</label>
            <Select
              :value="item.categoryId ?? undefined"
              allow-clear
              placeholder="未分类"
              :options="
                categories.map((category) => ({
                  value: category.id,
                  label: category.name,
                }))
              "
              @change="emit('update', { categoryId: ($event ?? null) as string | null })"
            />
          </div>
          <div class="property">
            <label>标签</label>
            <Select
              mode="multiple"
              :value="draftTagIds"
              :options="tags.map((tag) => ({ value: tag.id, label: tag.name }))"
              placeholder="添加标签"
              @change="handleTagsChange($event as string[])"
              @blur="commitTagDraft"
              @deselect="handleTagDeselect"
              @open-change="handleTagSelectOpenChange"
            />
          </div>
          <div class="property new-tag">
            <label>新建标签</label>
            <div class="new-tag-editor">
              <Input
                v-model:value="newTagName"
                placeholder="输入标签名称"
                @press-enter="handleCreateTag"
              />
              <Button @click="handleCreateTag">添加</Button>
            </div>
          </div>
          <div v-if="item.type === 'todo'" class="property">
            <label>到期时间</label>
            <DatePicker
              :value="formatDueAt(item.dueAt)"
              show-time
              value-format="YYYY-MM-DDTHH:mm"
              format="YYYY-MM-DD HH:mm"
              placeholder="请选择到期时间"
              @update:value="handleDueAt"
            />
          </div>
          <div v-if="item.type === 'todo'" class="property">
            <label>完成状态</label>
            <Button
              class="complete-button"
              :class="{ completed: item.todoStatus === 'completed' }"
              size="small"
              @click="
                emit('update', {
                  todoStatus: item.todoStatus === 'completed' ? 'pending' : 'completed',
                })
              "
            >
              {{ item.todoStatus === 'completed' ? '已完成' : '未完成' }}
            </Button>
          </div>
        </div>
      </section>
      <ReminderConfirmPanel :item-id="item.id" @created="emit('reminderCreated')" />
      <footer class="editor-footer">
        <span>创建于 {{ new Date(item.createdAt).toLocaleString('zh-CN') }}</span>
        <span>字数：{{ item.content.replace(/\s/g, '').length }}</span>
      </footer>
    </div>
    <div v-else class="empty-editor">
      <Empty description="选择一条记录开始编辑" />
    </div>
  </aside>
</template>

<script setup lang="ts">
/** 条目编辑器：编辑标题、正文与基础属性，并可将当前条目打开为桌面便签。 */
import {
  DeleteOutlined,
  DownloadOutlined,
  InboxOutlined,
  PushpinOutlined,
  StarFilled,
  StarOutlined,
  TagsOutlined,
} from '@antdv-next/icons'
import type { Dayjs } from 'dayjs'
import { computed, nextTick, ref, watch } from 'vue'
import { Button, DatePicker, Empty, Input, Segmented, Select } from 'antdv-next'
import type { Category, ItemDetail, Tag, UpdateItemInput } from '@shared/items'
import type { SaveState } from '@/composables/useItemAutoSave'
import ReminderConfirmPanel from './ReminderConfirmPanel.vue'
import { isSafeExternalUrl, renderMarkdown } from '@/utils/markdown'

const props = defineProps<{
  item: ItemDetail | undefined
  categories: Category[]
  tags: Tag[]
  saveState: SaveState
}>()
const emit = defineEmits<{
  update: [patch: UpdateItemInput]
  remove: []
  openSticky: []
  createTag: [name: string]
  retry: []
  reminderCreated: []
}>()
type DatePickerValue = string | Dayjs | Dayjs[] | null

const editorMode = ref<'edit' | 'preview'>('edit')
const exportMessage = ref('')
const renderedContent = computed(() => renderMarkdown(props.item?.content ?? ''))
watch(
  () => props.item?.id,
  () => {
    exportMessage.value = ''
  },
)
const newTagName = ref('')
const draftTagIds = ref<string[]>([])
const submittedTagIds = ref<string[]>([])
const isTagSelectOpen = ref(false)
const saveText = computed(
  () =>
    ({
      idle: '等待编辑',
      saving: '保存中…',
      saved: '已自动保存',
      failed: '保存失败，点击重试',
    })[props.saveState],
)

watch(
  [() => props.item?.id, () => props.item?.tags],
  ([, tags]) => {
    if (!isTagSelectOpen.value) {
      const tagIds = tags?.map((tag) => tag.id) ?? []
      draftTagIds.value = tagIds
      submittedTagIds.value = tagIds
    }
  },
  { immediate: true },
)

function handleContentChange(value: string | number | undefined) {
  emit('update', { content: String(value ?? '') })
}

function handleTagsChange(tagIds: string[]) {
  draftTagIds.value = [...tagIds]
}

function commitTagDraft() {
  if (draftTagIds.value.join() === submittedTagIds.value.join()) return

  // 失焦与关闭面板可能连续触发，记录已提交值以避免重复排队保存。
  submittedTagIds.value = [...draftTagIds.value]
  emit('update', { tagIds: [...draftTagIds.value] })
}

function handleTagDeselect() {
  void nextTick(() => {
    if (!isTagSelectOpen.value) commitTagDraft()
  })
}

function handleTagSelectOpenChange(open: boolean) {
  isTagSelectOpen.value = open
  if (!open) commitTagDraft()
}

function handleCreateTag() {
  const name = newTagName.value.trim()
  if (!name) return
  emit('createTag', name)
  newTagName.value = ''
}

async function handleMarkdownLink(event: MouseEvent) {
  const target = event.target as HTMLElement
  const anchor = target.closest('a')
  const href = anchor?.getAttribute('href') ?? ''
  if (!anchor) return
  event.preventDefault()
  if (isSafeExternalUrl(href)) {
    await window.desktopWorkspace.app.openExternal(href)
  }
}

async function exportCurrentMarkdown() {
  if (!props.item) return
  exportMessage.value = ''
  try {
    const result = await window.desktopWorkspace.dataSafety.exportItemMarkdown(props.item.id)
    exportMessage.value = result.message
  } catch {
    exportMessage.value = 'Markdown 导出失败，请稍后重试。'
  }
}

function formatDueAt(value: string | null) {
  return value ? value.slice(0, 16) : ''
}

// value-format 在运行时返回字符串，组件声明仍允许 Dayjs，需同时兼容两种值。
function handleDueAt(value: DatePickerValue) {
  const selectedDate = Array.isArray(value) ? value[0] : value
  const dueAt =
    typeof selectedDate === 'string'
      ? new Date(selectedDate).toISOString()
      : (selectedDate?.toISOString() ?? null)
  emit('update', { dueAt })
}
</script>

<style scoped lang="scss">
.editor-pane {
  min-width: 0;
  height: 100%;
  overflow: hidden;
  background: var(--dw-color-surface);
}

.editor-content {
  display: flex;
  min-height: 0;
  height: 100%;
  box-sizing: border-box;
  flex-direction: column;
  overflow-y: auto;
  padding: 28px;
  background: var(--dw-color-surface);
}

.editor-toolbar {
  position: sticky;
  top: -28px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 60px;
  gap: 16px;
  padding: 28px 0 14px;
  border-bottom: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface);
}

.status-pill {
  display: inline-flex;
  height: 32px;
  align-items: center;
  gap: 7px;
  padding-inline: 11px;
  border: 1px solid var(--dw-color-border);
  border-radius: 999px;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface-muted);
  font-size: 12px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #8b97a8;
  box-shadow: 0 0 0 3px rgb(139 151 168 / 14%);
}

.status-pill.saving {
  color: var(--dw-color-primary);
}

.status-pill.saving .status-dot {
  background: var(--dw-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-primary) 18%, transparent);
}

.status-pill.saved .status-dot {
  background: #35a16b;
  box-shadow: 0 0 0 3px rgb(53 161 107 / 15%);
}

.status-pill.failed {
  color: #e25a5a;
}

.status-pill.failed .status-dot {
  background: #e25a5a;
  box-shadow: 0 0 0 3px rgb(226 90 90 / 15%);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  border: 1px solid var(--dw-color-border);
  border-radius: 10px;
  background: var(--dw-color-surface-muted);
}

.toolbar-actions :deep(.ant-btn) {
  display: inline-flex;
  height: 32px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding-inline: 9px;
  border-radius: 7px;
  color: var(--dw-color-text-secondary);
}

.toolbar-actions :deep(.ant-btn:hover) {
  color: var(--dw-color-text);
  background: var(--dw-color-hover);
}

.toolbar-actions :deep(.toolbar-icon-button) {
  width: 32px;
  padding-inline: 0;
}

.toolbar-actions :deep(.active) {
  color: #e8a008;
  background: rgb(232 160 8 / 10%);
}

.editor-title {
  width: 100%;
  margin-top: 24px;
  padding: 2px 0 10px;
  color: var(--dw-color-text);
  background: transparent;
  font-size: 31px;
  font-weight: 750;
}

.type-row,
.property {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
}

.type-row {
  margin-top: 18px;
  padding: 12px 14px;
  border: 1px solid var(--dw-color-border);
  border-radius: 10px;
  background: var(--dw-color-surface-muted);
}

.type-row label,
.property label {
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  font-weight: 600;
}

.content-card {
  margin-top: 20px;
  padding: 12px 14px 14px;
  border: 1px solid var(--dw-color-border);
  border-radius: 14px;
  background: var(--dw-color-surface-muted);
}

.editor-textarea {
  width: 100%;
  color: var(--dw-color-text);
  background: transparent;
  font-size: 16px;
  line-height: 1.75;
}

.editor-textarea :deep(textarea) {
  min-height: 280px;
  padding: 14px 4px 6px;
  background: transparent;
  resize: vertical;
}

.content-toolbar {
  display: flex;
  min-height: 36px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 2px 10px;
  border-bottom: 1px solid var(--dw-color-border);
}

.export-message {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.markdown-preview {
  min-height: 260px;
  margin: 0;
  padding: 18px 4px 6px;
  overflow-wrap: anywhere;
  border: 0;
  border-radius: 0;
  color: var(--dw-color-text);
  background: transparent;
  font-size: 15px;
  line-height: 1.75;
}

.markdown-preview :deep(h1),
.markdown-preview :deep(h2),
.markdown-preview :deep(h3) {
  margin: 1em 0 0.45em;
  color: var(--dw-color-text);
  line-height: 1.3;
}

.markdown-preview :deep(p:first-child),
.markdown-preview :deep(h1:first-child),
.markdown-preview :deep(h2:first-child) {
  margin-top: 0;
}

.markdown-preview :deep(pre),
.markdown-preview :deep(code) {
  border-radius: 5px;
  background: rgb(125 145 175 / 12%);
  font-family: Consolas, 'SFMono-Regular', monospace;
}

.markdown-preview :deep(code) {
  padding: 2px 5px;
}

.markdown-preview :deep(pre) {
  padding: 12px 14px;
  overflow-x: auto;
}

.markdown-preview :deep(pre code) {
  padding: 0;
  background: transparent;
}

.markdown-preview :deep(blockquote) {
  margin-left: 0;
  padding-left: 14px;
  border-left: 3px solid var(--dw-color-primary);
  color: var(--dw-color-text-secondary);
}

.markdown-preview :deep(a) {
  color: var(--dw-color-primary);
}

.properties {
  display: grid;
  gap: 18px;
  margin-top: 20px;
  padding: 18px;
  border: 1px solid var(--dw-color-border);
  border-radius: 14px;
  background: var(--dw-color-surface-muted);
}

.properties-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--dw-color-border);
}

.properties-heading h2,
.properties-heading p {
  margin: 0;
}

.properties-heading h2 {
  color: var(--dw-color-text);
  font-size: 15px;
}

.properties-heading p {
  margin-top: 4px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.properties-heading > :deep(.anticon) {
  color: var(--dw-color-primary);
  font-size: 18px;
}

.properties-grid {
  display: grid;
  gap: 14px;
}

.property {
  min-height: 40px;
}

.new-tag-editor {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}

.new-tag-editor :deep(.ant-input),
.property :deep(.ant-input) {
  min-width: 0;
}

.property :deep(.ant-picker),
.property :deep(.ant-select) {
  width: 100%;
}

.complete-button {
  justify-self: start;
}

.complete-button.completed {
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
}

.editor-footer {
  display: flex;
  flex: 0 0 auto;
  justify-content: space-between;
  margin: 18px 4px 4px;
  padding-top: 16px;
  border-top: 1px solid var(--dw-color-border);
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.empty-editor {
  display: grid;
  height: 100%;
  place-items: center;
}

@media (max-width: 1040px) {
  .editor-content {
    padding: 22px 18px;
  }

  .editor-toolbar {
    top: -22px;
    gap: 10px;
    padding: 22px 0 10px;
  }

  .editor-title {
    margin-top: 20px;
    font-size: 26px;
  }

  .type-row,
  .property {
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 8px;
  }

  .content-card,
  .properties {
    padding: 14px;
  }

  .toolbar-button > span:last-child {
    display: none;
  }

  .toolbar-actions :deep(.toolbar-button) {
    width: 32px;
    padding-inline: 0;
  }
}
</style>
