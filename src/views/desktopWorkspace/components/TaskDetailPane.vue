<template>
  <aside v-if="task" class="detail-pane">
    <div class="detail-toolbar">
      <button class="icon-button back-button" type="button" aria-label="返回任务列表">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m14.5 5-7 7 7 7" />
        </svg>
      </button>
      <div class="toolbar-actions">
        <button
          class="icon-button pin-button"
          :class="{ active: task.pinned }"
          type="button"
          aria-label="置顶任务"
          @click="emit('togglePinned', task.id)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M8.1 3.5h7.8l-.7 5.1 3 3v1.6h-4.5v6.9l-1.8.9-1.8-.9v-6.9H5.6v-1.6l3-3-.5-5.1Z"
            />
          </svg>
        </button>
        <button
          class="icon-button favorite-button"
          :class="{ active: task.favorite }"
          type="button"
          aria-label="收藏任务"
          @click="emit('toggleFavorite', task.id)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path
              d="m12 2.8 2.72 5.5 6.07.88-4.4 4.29 1.04 6.06L12 16.68 6.57 19.53l1.04-6.06-4.4-4.29 6.07-.88L12 2.8Z"
            />
          </svg>
        </button>
        <button class="icon-button more-button" type="button" aria-label="更多操作">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        </button>
      </div>
    </div>
    <input
      class="detail-title"
      :value="task.title"
      aria-label="任务标题"
      @change="handleTaskUpdate({ title: ($event.target as HTMLInputElement).value })"
    />
    <div class="tags">
      <span v-for="tag in task.tags" :key="tag" class="tag"><i></i>{{ tag }}</span
      ><button class="add-tag" type="button">＋ 添加标签</button>
    </div>
    <div class="reminder-line">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <span>{{ task.dueText || '今天 18:00' }}</span>
      <button type="button" aria-label="移除提醒" @click="handleTaskUpdate({ dueText: '' })">
        ×
      </button>
    </div>
    <div class="editor-wrap">
      <textarea
        :value="task.content"
        aria-label="任务内容"
        placeholder="输入内容，支持 Markdown 格式..."
        @input="handleTaskUpdate({ content: ($event.target as HTMLTextAreaElement).value })"
      ></textarea>
    </div>
    <footer class="editor-footer">
      <span class="saved-status">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 2.6 2.6L16 9" />
        </svg>
        已自动保存
      </span>
      <span>字数：{{ wordCount }}</span>
    </footer>
  </aside>
</template>

<script setup lang="ts">
/** 任务详情编辑器，承载任务标题、分类、提醒时间与 Markdown 正文的就地编辑。 */
import { computed } from 'vue'
import type { WorkspaceTask } from '@/types/workspace'

const props = defineProps<{ task: WorkspaceTask | undefined }>()
const emit = defineEmits<{
  updateTask: [taskId: string, patch: Partial<WorkspaceTask>]
  toggleFavorite: [taskId: string]
  togglePinned: [taskId: string]
}>()
const wordCount = computed(() => props.task?.content?.replace(/\s/g, '').length ?? 0)
function handleTaskUpdate(patch: Partial<WorkspaceTask>) {
  if (props.task) emit('updateTask', props.task.id, patch)
}
</script>

<style scoped lang="scss">
.detail-pane {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 28px 28px 48px;
  background: #fff;
}
.detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 38px;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}
.icon-button {
  display: grid;
  width: 34px;
  height: 34px;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 6px;
  color: #728096;
  background: transparent;
}
.icon-button:hover {
  background: #eef3fc;
}
.icon-button svg {
  width: 26px;
  height: 26px;
}
.back-button {
  margin-left: -8px;
  color: #56657a;
}
.pin-button {
  color: #3978f6;
}
.pin-button:not(.active) {
  color: #95a1b0;
}
.favorite-button {
  color: #f6af04;
}
.favorite-button:not(.active) {
  color: #a3aebe;
}
.detail-title {
  width: 100%;
  margin-top: 56px;
  padding: 0;
  border: 0;
  outline: 0;
  color: #17243a;
  background: transparent;
  font-size: 33px;
  font-weight: 750;
  line-height: 1.3;
  letter-spacing: 0.3px;
}
.detail-title:focus {
  box-shadow: 0 2px #76a2ff;
}
.tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 11px;
  margin-top: 28px;
}
.tag,
.add-tag {
  display: inline-flex;
  align-items: center;
  height: 47px;
  gap: 11px;
  padding: 0 14px;
  border: 1px solid #d7dde7;
  border-radius: 8px;
  color: #344157;
  background: #fff;
  font-size: 16px;
}
.tag i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #3978f6;
}
.tag:nth-child(2) i {
  background: #8555f3;
}
.add-tag {
  border-style: dashed;
  color: #7b8798;
}
.add-tag:hover {
  border-color: #3978f6;
  color: #3978f6;
}
.reminder-line {
  display: flex;
  align-items: center;
  gap: 13px;
  height: 79px;
  margin-top: 17px;
  border-bottom: 1px solid #d7dde7;
  color: #f0a500;
  font-size: 18px;
}
.reminder-line svg {
  width: 25px;
  height: 25px;
}
.reminder-line button {
  margin-left: auto;
  border: 0;
  color: #7b8798;
  background: transparent;
  font-size: 29px;
  font-weight: 200;
}
.editor-wrap {
  display: flex;
  flex: 1;
  min-height: 260px;
  margin-top: 25px;
  border: 1px solid #d6dee8;
  border-radius: 8px;
  overflow: hidden;
}
.editor-wrap textarea {
  width: 100%;
  min-height: 100%;
  resize: none;
  padding: 15px 19px;
  border: 0;
  outline: 0;
  color: #2c384b;
  font-size: 17px;
  line-height: 1.7;
}
.editor-wrap textarea::placeholder {
  color: #9ba5b5;
}
.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 25px;
  color: #8a96a7;
  font-size: 16px;
}
.saved-status {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}
.saved-status svg {
  width: 22px;
  height: 22px;
}
</style>
