<script setup lang="ts">
/** 条目编辑器：编辑标题、正文与基础属性，并可将当前条目打开为桌面便签。 */
import { computed, ref, watch } from 'vue'
import { Button, DatePicker, Empty, Input, Segmented, Select } from 'antdv-next'
import type { Category, ItemDetail, Tag, UpdateItemInput } from '../../../../shared/items'
import type { SaveState } from '../../../composables/useItemAutoSave'
import ReminderConfirmPanel from './ReminderConfirmPanel.vue'
import { isSafeExternalUrl, renderMarkdown } from '../../../utils/markdown'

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
const selectedTagIds = computed(() => props.item?.tags.map((tag) => tag.id) ?? [])
const saveText = computed(
  () =>
    ({
      idle: '等待编辑',
      saving: '保存中…',
      saved: '已自动保存',
      failed: '保存失败，点击重试',
    })[props.saveState],
)

function handleTagsChange(tagIds: string[]) {
  emit('update', { tagIds })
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

function handleDueAt(value: string | null) {
  emit('update', { dueAt: value ? new Date(value).toISOString() : null })
}
</script>

<template>
  <aside class="editor-pane">
    <div v-if="item" class="editor-content">
      <header class="editor-toolbar">
        <Button
          class="status"
          :class="saveState"
          type="text"
          :auto-insert-space="false"
          @click="saveState === 'failed' && emit('retry')"
        >
          {{ saveText }}
        </Button>
        <div class="toolbar-actions">
          <Button type="text" aria-label="导出 Markdown" @click="exportCurrentMarkdown">
            导出
          </Button>
          <Button type="text" aria-label="打开桌面便签" @click="emit('openSticky')"> 便签 </Button>
          <Button
            type="text"
            :class="{ active: item.isFavorite }"
            aria-label="收藏"
            @click="emit('update', { isFavorite: !item.isFavorite })"
          >
            ★
          </Button>
          <Button
            type="text"
            aria-label="归档"
            @click="
              emit('update', {
                status: item.status === 'archived' ? 'active' : 'archived',
              })
            "
          >
            ▱
          </Button>
          <Button danger type="text" aria-label="删除" @click="emit('remove')"> 删除 </Button>
        </div>
      </header>
      <Input
        class="editor-title"
        :value="item.title"
        variant="borderless"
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
        :auto-size="{ minRows: 10 }"
        placeholder="输入内容，支持基础 Markdown 格式…"
        aria-label="条目正文"
        @update:value="emit('update', { content: $event })"
      />
      <article
        v-else
        class="markdown-preview"
        aria-label="Markdown 预览"
        @click="handleMarkdownLink"
        v-html="renderedContent"
      ></article>
      <section class="properties">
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
            :value="selectedTagIds"
            :options="tags.map((tag) => ({ value: tag.id, label: tag.name }))"
            placeholder="添加标签"
            @change="handleTagsChange($event as string[])"
          />
        </div>
        <div class="new-tag">
          <Input v-model:value="newTagName" placeholder="新建标签" @press-enter="handleCreateTag" />
          <Button size="small" @click="handleCreateTag">添加</Button>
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
  -ms-overflow-style: none;
  padding: 28px;
  background: var(--dw-color-surface);
  scrollbar-width: none;
}

.editor-content::-webkit-scrollbar {
  display: none;
}

.editor-toolbar {
  position: sticky;
  top: -28px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 35px;
  padding: 28px 0 12px;
  background: var(--dw-color-surface);
}

.status {
  padding: 0;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
}

.status.saving {
  color: var(--dw-color-primary);
}

.status.failed {
  color: #e65353;
  text-decoration: underline;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.toolbar-actions :deep(.active) {
  color: #f0a500;
}

.editor-title {
  width: 100%;
  margin-top: 40px;
  padding: 0 0 9px;
  border-bottom: 1px solid transparent;
  color: var(--dw-color-text);
  font-size: 31px;
  font-weight: 750;
}

.editor-title:focus-within {
  border-bottom-color: var(--dw-color-primary);
}

.type-row,
.property {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}

.type-row {
  margin-top: 22px;
}

.type-row label,
.property label {
  color: var(--dw-color-text-secondary);
  font-size: 14px;
}

.editor-textarea {
  width: 100%;
  flex: 1;
  margin: 12px 0 24px;
  color: var(--dw-color-text);
  font-size: 16px;
  line-height: 1.7;
}

.editor-textarea :deep(textarea) {
  min-height: 230px;
  resize: vertical;
}

.content-toolbar {
  display: flex;
  min-height: 32px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 24px;
}

.export-message {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.markdown-preview {
  min-height: 260px;
  margin: 12px 0 24px;
  padding: 18px 20px;
  overflow-wrap: anywhere;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  color: var(--dw-color-text);
  background: var(--dw-color-surface-muted);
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
  gap: 15px;
  padding-top: 18px;
  border-top: 1px solid var(--dw-color-border);
}

.new-tag {
  display: flex;
  margin-left: 100px;
  gap: 8px;
}

.new-tag :deep(.ant-input),
.property :deep(.ant-input) {
  min-width: 0;
}

.property :deep(.ant-picker) {
  width: 100%;
}

.complete-button.completed {
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
}

.editor-footer {
  display: flex;
  flex: 0 0 auto;
  justify-content: space-between;
  margin: 20px 0 4px;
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
    padding: 22px 0 10px;
  }

  .editor-title {
    margin-top: 28px;
    font-size: 26px;
  }

  .type-row,
  .property {
    grid-template-columns: 70px minmax(0, 1fr);
    gap: 8px;
  }

  .new-tag {
    margin-left: 78px;
  }

  .editor-textarea {
    margin: 18px 0;
  }
}
</style>
