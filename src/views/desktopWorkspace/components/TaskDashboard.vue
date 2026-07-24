<script setup lang="ts">
/** 当日工作概览面板：按业务状态组织任务，并提供新建和选择入口。 */
import { computed } from 'vue'
import type { WorkspaceTask } from '../../../types/workspace'
import TaskGroup from './TaskGroup.vue'

const props = defineProps<{ tasks: WorkspaceTask[]; selectedTaskId: string }>()
const emit = defineEmits<{
  addTask: []
  selectTask: [taskId: string]
  toggleComplete: [taskId: string]
  toggleFavorite: [taskId: string]
}>()
const overdueTasks = computed(() => props.tasks.filter((task) => task.kind === 'overdue'))
const todayTasks = computed(() => props.tasks.filter((task) => task.kind === 'today'))
const reminderTasks = computed(() => props.tasks.filter((task) => task.kind === 'reminder'))
const recentTasks = computed(() => props.tasks.filter((task) => task.kind === 'recent'))
</script>

<template>
  <main class="dashboard">
    <section class="day-summary">
      <div>
        <h1>7月21日 星期二</h1>
        <p>今天有 3 项待办，1 个提醒</p>
      </div>
      <button class="add-button" type="button" aria-label="新建待办" @click="emit('addTask')">
        <span></span><span></span>
      </button>
    </section>
    <div class="dashboard-groups">
      <TaskGroup
        title="逾期事项"
        :tasks="overdueTasks"
        badge-text="1"
        badge-tone="red"
        :selected-task-id="selectedTaskId"
        @select="emit('selectTask', $event)"
        @toggle-complete="emit('toggleComplete', $event)"
        @toggle-favorite="emit('toggleFavorite', $event)"
      />
      <TaskGroup
        title="今天待办"
        :tasks="todayTasks"
        badge-text="2"
        :selected-task-id="selectedTaskId"
        @select="emit('selectTask', $event)"
        @toggle-complete="emit('toggleComplete', $event)"
        @toggle-favorite="emit('toggleFavorite', $event)"
      />
      <TaskGroup
        title="即将提醒"
        :tasks="reminderTasks"
        badge-text="1"
        badge-tone="yellow"
        :selected-task-id="selectedTaskId"
        @select="emit('selectTask', $event)"
        @toggle-complete="emit('toggleComplete', $event)"
        @toggle-favorite="emit('toggleFavorite', $event)"
      />
      <TaskGroup
        title="最近记录"
        :tasks="recentTasks"
        :selected-task-id="selectedTaskId"
        @select="emit('selectTask', $event)"
        @toggle-complete="emit('toggleComplete', $event)"
        @toggle-favorite="emit('toggleFavorite', $event)"
      />
    </div>
  </main>
</template>

<style scoped lang="scss">
.dashboard {
  min-width: 0;
  padding: 20px 18px;
  border-right: 1px solid #e1e7f0;
  background: #f8fafc;
}
.day-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 119px;
  padding: 23px 25px;
  border: 1px solid #dce4ee;
  border-radius: 9px;
  background: #fff;
}
.day-summary h1 {
  margin: 0 0 9px;
  color: #17243a;
  font-size: 28px;
  line-height: 1.2;
  letter-spacing: 0.2px;
}
.day-summary p {
  margin: 0;
  color: #5d687a;
  font-size: 17px;
}
.add-button {
  position: relative;
  display: grid;
  width: 63px;
  height: 63px;
  flex: 0 0 63px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(145deg, #4a85ff, #1e61e9);
  box-shadow: 0 8px 16px rgb(46 103 238 / 25%);
}
.add-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 11px 18px rgb(46 103 238 / 32%);
}
.add-button span {
  position: absolute;
  width: 27px;
  border-top: 2px solid #fff;
}
.add-button span:last-child {
  transform: rotate(90deg);
}
.dashboard-groups {
  display: grid;
  gap: 16px;
  margin-top: 16px;
}
</style>
