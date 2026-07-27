<template>
  <section class="task-group">
    <header class="group-heading">
      <h2>{{ title }}</h2>
      <span v-if="badgeText" class="badge" :class="badgeTone">{{ badgeText }}</span>
    </header>
    <div class="task-list">
      <button
        v-for="task in tasks"
        :key="task.id"
        class="task-row"
        :class="[{ selected: selectedTaskId === task.id }, task.kind]"
        type="button"
        @click="emit('select', task.id)"
      >
        <span v-if="task.kind === 'reminder'" class="task-symbol reminder-symbol">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M18 10a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 22h4" />
          </svg>
        </span>
        <span v-else-if="task.kind === 'recent'" class="task-symbol document-symbol">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6" />
          </svg>
        </span>
        <span
          v-else
          class="check-box"
          :class="{ checked: task.completed }"
          role="checkbox"
          :aria-checked="task.completed"
          @click.stop="emit('toggleComplete', task.id)"
          ><svg
            v-if="task.completed"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <path d="m5 12 4.2 4.2L19 6.8" />
          </svg>
        </span>
        <span class="task-title" :class="{ completed: task.completed }">{{ task.title }}</span>
        <span v-if="task.dueText" class="due-text">{{ task.dueText }}</span>
        <span
          class="row-action"
          :class="{ favorite: task.favorite, pinned: task.pinned }"
          role="button"
          :aria-label="task.pinned ? '取消置顶' : '切换收藏'"
          tabindex="0"
          @click.stop="emit('toggleFavorite', task.id)"
          @keydown.enter.stop="emit('toggleFavorite', task.id)"
        >
          <svg
            v-if="task.pinned"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
          >
            <path d="M9 4h6l-.8 5 3.3 3.3H6.5L9.8 9 9 4ZM12 12.3V21" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path
              d="m12 3 2.75 5.57 6.15.89-4.45 4.33 1.05 6.11L12 17l-5.5 2.9 1.05-6.11L3.1 9.46l6.15-.89L12 3Z"
            />
          </svg>
        </span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
/** 工作台任务分组，统一呈现待办、提醒和最近记录的列表行。 */
import type { WorkspaceTask } from '@/types/workspace'

withDefaults(
  defineProps<{
    title: string
    tasks: WorkspaceTask[]
    badgeText?: string
    badgeTone?: 'blue' | 'red' | 'yellow'
    selectedTaskId?: string
  }>(),
  { badgeText: '', badgeTone: 'blue', selectedTaskId: '' },
)
const emit = defineEmits<{
  select: [taskId: string]
  toggleComplete: [taskId: string]
  toggleFavorite: [taskId: string]
}>()
</script>

<style scoped lang="scss">
.task-group {
  overflow: hidden;
  border: 1px solid #dce3ec;
  border-radius: 9px;
  background: #fff;
}
.group-heading {
  display: flex;
  align-items: center;
  gap: 13px;
  height: 50px;
  padding: 0 16px;
  border-bottom: 1px solid #e3e8ef;
}
.group-heading h2 {
  margin: 0;
  color: #1e2b3f;
  font-size: 19px;
  font-weight: 700;
}
.badge {
  display: grid;
  min-width: 23px;
  height: 23px;
  padding: 0 6px;
  place-items: center;
  border-radius: 12px;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}
.badge.blue {
  background: #3d7bf5;
}
.badge.red {
  background: #f05252;
}
.badge.yellow {
  background: #f8ad0c;
}
.task-row {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 59px;
  gap: 16px;
  padding: 0 17px;
  border: 0;
  border-bottom: 1px solid #e7ebf1;
  color: #2b374b;
  background: #fff;
  text-align: left;
}
.task-row:last-child {
  border-bottom: 0;
}
.task-row:hover,
.task-row.selected {
  background: #f7faff;
}
.check-box {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
  border: 2px solid #a9b4c3;
  border-radius: 3px;
  color: #fff;
}
.check-box.checked {
  border-color: #3978f6;
  background: #3978f6;
}
.check-box svg {
  width: 17px;
  height: 17px;
}
.task-symbol {
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
}
.task-symbol svg {
  width: 100%;
  height: 100%;
}
.reminder-symbol {
  color: #f2aa00;
}
.document-symbol {
  color: #8996a8;
}
.task-title {
  overflow: hidden;
  flex: 1;
  color: #2b374b;
  font-size: 17px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.task-title.completed {
  color: #9ba6b5;
  text-decoration: line-through;
}
.due-text {
  color: #f14949;
  font-size: 16px;
  white-space: nowrap;
}
.reminder .due-text {
  color: #f2a500;
}
.recent .due-text {
  color: #8c98a9;
}
.row-action {
  display: grid;
  width: 25px;
  height: 25px;
  flex: 0 0 25px;
  place-items: center;
  border-radius: 5px;
  color: #98a5b6;
}
.row-action:hover {
  background: #e9f0fd;
}
.row-action svg {
  width: 24px;
  height: 24px;
}
.row-action.favorite {
  color: #f5ad05;
  fill: currentColor;
}
.row-action.pinned {
  color: #8996a8;
}
</style>
