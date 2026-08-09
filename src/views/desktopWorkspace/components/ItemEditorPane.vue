<template>
  <aside class="editor-pane">
    <div v-if="item" v-subtle-scrollbar class="editor-content dw-scrollable">
      <header class="editor-toolbar">
        <span class="status-pill" :class="isDeletedItem ? 'idle' : saveState">
          <span class="status-dot" aria-hidden="true"></span>
          {{ isDeletedItem ? '回收站' : saveText }}
        </span>
        <div class="toolbar-actions">
          <template v-if="isDeletedItem">
            <Button type="primary" size="small" @click="emit('restore')">恢复</Button>
            <Button danger size="small" @click="emit('purge')">彻底删除</Button>
          </template>
          <template v-else>
            <Button
              class="toolbar-icon-button"
              type="text"
              size="small"
              aria-label="导出 Markdown"
              title="导出 Markdown"
              @click="exportCurrentMarkdown"
            >
              <DownloadOutlined />
            </Button>
            <Button
              class="toolbar-icon-button"
              type="text"
              size="small"
              aria-label="打开桌面便签"
              title="打开桌面便签"
              @click="emit('openSticky')"
            >
              <PushpinOutlined />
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
            <Dropdown
              :menu="{ items: editorActionItems, onClick: handleEditorAction }"
              :trigger="['click']"
              placement="bottomRight"
            >
              <Button class="toolbar-icon-button" type="text" size="small" aria-label="更多操作">
                <MoreOutlined />
              </Button>
            </Dropdown>
          </template>
        </div>
      </header>
      <Input
        class="editor-title"
        :value="item.title"
        variant="underlined"
        placeholder="无标题"
        aria-label="条目标题"
        :readonly="isDeletedItem"
        @update:value="emit('update', { title: $event })"
      />
      <section v-if="isDeletedItem" class="trash-banner">
        <p>此条目位于回收站，可恢复或彻底删除；超过 7 天将自动清除。</p>
      </section>
      <section class="content-card">
        <div class="content-toolbar">
          <Segmented
            v-model:value="editorMode"
            :disabled="isDeletedItem"
            :options="[
              { label: '编辑', value: 'edit' },
              { label: '预览', value: 'preview' },
            ]"
          />
          <span v-if="exportMessage" class="export-message">{{ exportMessage }}</span>
        </div>
        <Input.TextArea
          v-if="editorMode === 'edit' && !isDeletedItem"
          :key="item.id"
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
      <div v-if="!isDeletedItem" class="editor-side-column">
        <section class="properties">
          <header class="properties-heading">
            <span class="properties-heading-icon" aria-hidden="true">
              <FileTextOutlined />
            </span>
            <div class="properties-heading-copy">
              <h2>整理信息</h2>
              <p>通过分类与标签，让记录更容易查找和归档。</p>
            </div>
          </header>
          <div class="properties-grid">
            <div class="property">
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
            <div class="property">
              <label>分类</label>
              <div class="category-content">
                <div class="category-select-field">
                  <Select
                    class="category-select"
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
                  >
                    <template #prefix>
                      <i
                        v-if="selectedCategory"
                        class="category-prefix-dot"
                        :style="{ background: selectedCategory.color }"
                        aria-hidden="true"
                      />
                    </template>
                  </Select>
                </div>
                <button
                  class="category-manage-button"
                  type="button"
                  @click="emit('manageCategories')"
                >
                  管理分类
                </button>
              </div>
            </div>
            <div class="property">
              <label>标签</label>
              <Select
                class="tag-select"
                mode="multiple"
                :value="draftTagIds"
                :options="tags.map((tag) => ({ value: tag.id, label: tag.name }))"
                placeholder="选择需要的标签"
                @change="handleTagsChange($event as string[])"
                @blur="commitTagDraft"
                @deselect="handleTagDeselect"
                @open-change="handleTagSelectOpenChange"
              />
            </div>
            <div class="property new-tag">
              <label>新建标签</label>
              <div class="new-tag-editor">
                <div class="new-tag-input-field">
                  <Input
                    v-model:value="newTagName"
                    class="new-tag-input"
                    placeholder="输入标签名称（最多 20 字）"
                    :maxlength="MAX_TAG_NAME_LENGTH"
                    @press-enter="handleCreateTag"
                  />
                  <span class="new-tag-count" aria-hidden="true">
                    {{ newTagName.length }} / {{ MAX_TAG_NAME_LENGTH }}
                  </span>
                </div>
                <Button
                  class="new-tag-create-button"
                  type="primary"
                  :disabled="!newTagName.trim()"
                  @click="handleCreateTag"
                >
                  添加
                </Button>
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
      </div>
      <footer class="editor-footer">
        <span v-if="item.deletedAt">
          删除于 {{ new Date(item.deletedAt).toLocaleString('zh-CN') }}
        </span>
        <span v-else>创建于 {{ new Date(item.createdAt).toLocaleString('zh-CN') }}</span>
        <span>字数：{{ item.content.replace(/\s/g, '').length }}</span>
      </footer>
    </div>
    <div v-else class="empty-editor">
      <img class="empty-editor-image" :src="emptyEditorIllustration" alt="" />
      <p class="empty-editor-description">选择一条记录开始编辑</p>
    </div>
  </aside>
</template>

<script setup lang="ts">
/** 条目编辑器：编辑标题、正文与基础属性，并可将当前条目打开为桌面便签。 */
import {
  DownloadOutlined,
  FileTextOutlined,
  MoreOutlined,
  PushpinOutlined,
  StarFilled,
  StarOutlined,
} from '@antdv-next/icons'
import type { Dayjs } from 'dayjs'
import { computed, nextTick, ref, watch } from 'vue'
import { Button, DatePicker, Dropdown, Input, Segmented, Select } from 'antdv-next'
import type { Category, ItemDetail, Tag, UpdateItemInput } from '@shared/items'
import type { SaveState } from '@/composables/useItemAutoSave'
import emptyEditorIllustration from '@/assets/images/empty_02.svg'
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
  restore: []
  purge: []
  openSticky: []
  createTag: [name: string]
  manageCategories: []
  reminderCreated: []
}>()
type DatePickerValue = string | Dayjs | Dayjs[] | null

const editorMode = ref<'edit' | 'preview'>('edit')
const exportMessage = ref('')
const renderedContent = computed(() => renderMarkdown(props.item?.content ?? ''))
const isDeletedItem = computed(() => props.item?.status === 'deleted')
const selectedCategory = computed(() =>
  props.categories.find((category) => category.id === props.item?.categoryId),
)
const MAX_TAG_NAME_LENGTH = 20
// 编辑器次级操作统一放入更多菜单，避免危险操作与高频操作并列。
const editorActionItems = computed(() => [
  { key: 'archive', label: props.item?.status === 'archived' ? '取消归档' : '归档' },
  { type: 'divider' as const },
  { key: 'delete', label: '删除', danger: true },
])

watch(
  () => props.item?.id,
  () => {
    exportMessage.value = ''
    if (props.item?.status === 'deleted') editorMode.value = 'preview'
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
      failed: '保存失败',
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

/** 根据更多菜单中的操作更新当前条目，删除操作仍沿用原有确认流程。 */
function handleEditorAction({ key }: { key: string }) {
  const currentItem = props.item
  if (!currentItem) return

  if (key === 'archive') {
    emit('update', { status: currentItem.status === 'archived' ? 'active' : 'archived' })
    return
  }

  if (key === 'delete') emit('remove')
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
  display: grid;
  min-height: 0;
  height: 100%;
  box-sizing: border-box;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 300px);
  grid-auto-rows: min-content;
  align-content: start;
  column-gap: 24px;
  row-gap: 0;
  overflow-y: auto;
  padding: 22px;
  background: var(--dw-color-surface);
}

.editor-toolbar {
  position: sticky;
  top: -22px;
  z-index: 2;
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  justify-content: space-between;
  min-height: 52px;
  gap: 12px;
  padding: 22px 0 12px;
  border-bottom: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface);
}

.trash-banner {
  grid-column: 1 / -1;
  margin: 0 0 14px;
  padding: 10px 12px;
  border: 1px solid var(--dw-color-warning-border);
  border-radius: 8px;
  background: var(--dw-color-warning-soft);
}

.trash-banner p {
  margin: 0;
  color: var(--dw-color-warning);
  font-size: 13px;
  line-height: 1.5;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dw-color-text-tertiary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-text-tertiary) 14%, transparent);
}

.status-pill.saving {
  color: var(--dw-color-primary);
}

.status-pill.saving .status-dot {
  background: var(--dw-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-primary) 18%, transparent);
}

.status-pill.saved .status-dot {
  background: var(--dw-color-success);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-success) 15%, transparent);
}

.status-pill.failed {
  color: var(--dw-color-error);
}

.status-pill.failed .status-dot {
  background: var(--dw-color-error);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-error) 15%, transparent);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-actions :deep(.ant-btn) {
  display: inline-flex;
  height: 32px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding-inline: 9px;
  border-radius: 7px;
}

.toolbar-actions :deep(.toolbar-icon-button) {
  width: 32px;
  padding-inline: 0;
  color: var(--dw-color-text-secondary);
}

.toolbar-actions :deep(.toolbar-icon-button:hover) {
  color: var(--dw-color-text);
  background: var(--dw-color-hover);
}

.toolbar-actions :deep(.active) {
  color: var(--dw-color-favorite);
  background: color-mix(in srgb, var(--dw-color-favorite) 10%, transparent);
}

.editor-title {
  width: 100%;
  grid-column: 1 / -1;
  margin-top: 20px;
  padding: 2px 0 10px;
  color: var(--dw-color-text);
  background: transparent;
  font-size: 28px;
  font-weight: 700;
}

.property {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.property label {
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  font-weight: 600;
}

.content-card {
  grid-column: 1;
  grid-row: 3;
  margin-top: 20px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.editor-textarea {
  width: 100%;
  color: var(--dw-color-text);
  background: transparent;
  font-size: 16px;
  line-height: 1.75;
}

.editor-textarea,
.editor-textarea :deep(textarea) {
  overflow-y: hidden !important;
  scrollbar-width: none;
  resize: none;
}

.editor-textarea :deep(textarea) {
  min-height: 280px;
  padding: 14px 4px 6px;
  background: transparent;
}

/* 面板连续变宽或变窄时，阻止自动高度测量阶段闪现 Windows 原生滚动条。 */
.editor-textarea::-webkit-scrollbar,
.editor-textarea :deep(textarea::-webkit-scrollbar) {
  display: none;
  width: 0;
  height: 0;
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

.content-toolbar :deep(.ant-segmented-item-label) {
  min-width: 64px;
  padding-inline: 16px;
  text-align: center;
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
  background: color-mix(in srgb, var(--dw-color-text-secondary) 12%, transparent);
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
  padding: 16px;
  border: 1px solid var(--dw-color-border);
  border-radius: 10px;
  background: var(--dw-color-surface);
}

.properties-heading {
  display: flex;
  align-items: center;
  gap: 12px;
}

.properties-heading-icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 8px;
  color: var(--dw-color-primary);
  background: var(--dw-color-primary-soft);
  font-size: 16px;
}

.properties-heading-copy {
  min-width: 0;
  flex: 1;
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

.properties-grid {
  display: grid;
  gap: 14px;
}

.property {
  min-height: 40px;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
}

.category-content {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.category-select-field {
  min-width: 160px;
  flex: 1 1 220px;
}

.category-prefix-dot {
  display: block;
  width: 8px;
  height: 8px;
  flex: 0 0 8px;
  border-radius: 50%;
}

.category-manage-button {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  margin-left: auto;
  padding: 0;
  border: 0;
  color: var(--dw-color-primary);
  background: transparent;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.category-manage-button:hover {
  color: var(--dw-color-primary-strong);
}

.new-tag-editor {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.new-tag-editor :deep(.ant-input),
.property :deep(.ant-input) {
  min-width: 0;
}

.new-tag-input-field {
  position: relative;
  min-width: 0;
}

.new-tag-input-field :deep(.ant-input) {
  height: 32px;
  padding-right: 68px;
  border-radius: 8px;
}

.new-tag-count {
  position: absolute;
  top: 50%;
  right: 12px;
  color: var(--dw-color-text-tertiary);
  font-size: 12px;
  line-height: 1;
  pointer-events: none;
  transform: translateY(-50%);
}

.property :deep(.ant-picker),
.property :deep(.ant-select) {
  width: 100%;
}

.property :deep(.ant-select-selector),
.new-tag-create-button {
  min-height: 32px;
  border-radius: 8px;
}

.new-tag-create-button {
  height: 32px;
}

.tag-select :deep(.ant-select-selection-item) {
  border: 0;
  border-radius: 999px;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface-disabled);
}

.complete-button {
  justify-self: start;
}

.complete-button.completed {
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
}

.editor-side-column {
  display: grid;
  grid-column: 2;
  grid-row: 3;
  align-self: start;
  gap: 20px;
  margin-top: 20px;
}

.editor-side-column :deep(.reminder-panel) {
  margin-top: 0;
}

.editor-footer {
  display: flex;
  flex: 0 0 auto;
  grid-column: 1;
  grid-row: 6;
  justify-content: space-between;
  margin: 8px 0 4px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.empty-editor {
  display: grid;
  height: 100%;
  place-items: center;
}
.empty-editor {
  align-content: center;
  gap: 16px;
  text-align: center;
}
.empty-editor-image {
  width: min(100%, 130px);
  height: auto;
}
.empty-editor-description {
  margin: 0;
  color: var(--dw-color-text-tertiary);
}

@media (max-width: 1280px) {
  .editor-content {
    display: flex;
    flex-direction: column;
  }

  .content-card {
    order: 1;
  }

  .editor-side-column {
    order: 3;
    align-self: stretch;
  }

  .editor-footer {
    order: 2;
  }
}

@media (max-width: 1040px) {
  .editor-content {
    padding: 18px;
  }

  .editor-toolbar {
    top: -18px;
    gap: 10px;
    padding: 18px 0 10px;
  }

  .editor-title {
    margin-top: 20px;
    font-size: 24px;
  }

  .property {
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 8px;
  }

  .properties {
    padding: 14px;
  }
}
</style>
