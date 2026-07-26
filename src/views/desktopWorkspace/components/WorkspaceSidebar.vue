<script setup lang="ts">
/** 侧边导航：提供条目查询、分类过滤与设置入口。 */
import {
  AppstoreOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  InboxOutlined,
  SettingOutlined,
  StarOutlined,
} from '@antdv-next/icons'
import { Button } from 'antdv-next'
import type { Component } from 'vue'
import type { Category } from '../../../../shared/items'

export type WorkspaceView =
  | 'today'
  | 'all'
  | 'recent'
  | 'favorite'
  | 'archive'
  | 'settings'

defineProps<{
  activeView: WorkspaceView
  activeCategoryId: string
  categories: Category[]
}>()
const emit = defineEmits<{
  changeView: [view: WorkspaceView]
  changeCategory: [categoryId: string]
}>()
const navigationItems: { id: Exclude<WorkspaceView, 'settings'>; label: string; icon: Component }[] =
  [
    { id: 'today', label: '今天', icon: CalendarOutlined },
    { id: 'all', label: '全部', icon: AppstoreOutlined },
    { id: 'recent', label: '最近', icon: ClockCircleOutlined },
    { id: 'favorite', label: '收藏', icon: StarOutlined },
    { id: 'archive', label: '归档', icon: InboxOutlined },
  ]
</script>

<template>
  <aside class="sidebar">
    <nav class="navigation" aria-label="条目导航">
      <Button
        v-for="item in navigationItems"
        :key="item.id"
        class="navigation-item"
        :class="{ active: activeView === item.id && !activeCategoryId }"
        type="text"
        :auto-insert-space="false"
        @click="emit('changeView', item.id)"
      >
        <component :is="item.icon" class="navigation-icon" />
        <span>{{ item.label }}</span>
      </Button>
    </nav>
    <section class="category-panel">
      <div class="category-heading">分类</div>
      <Button
        v-for="category in categories"
        :key="category.id"
        class="category-item"
        :class="{ active: activeCategoryId === category.id }"
        type="text"
        :auto-insert-space="false"
        @click="emit('changeCategory', category.id)"
      >
        <i :style="{ background: category.color }"></i>
        <span>{{ category.name }}</span>
      </Button>
    </section>
    <Button
      class="settings-button"
      :class="{ active: activeView === 'settings' }"
      type="text"
      :auto-insert-space="false"
      @click="emit('changeView', 'settings')"
    >
      <SettingOutlined />
      <span>设置</span>
    </Button>
  </aside>
</template>

<style scoped lang="scss">
.sidebar {
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  padding: 21px 18px 30px;
  border-right: 1px solid var(--dw-color-border);
  background: linear-gradient(150deg, var(--dw-color-canvas), var(--dw-color-surface) 70%);
}

.navigation {
  display: grid;
  flex: 0 0 auto;
  gap: 8px;
}

.navigation-item,
.category-item,
.settings-button {
  --ant-btn-border-width: 1px;
  --ant-btn-border-color: transparent;
  --ant-btn-border-color-hover: transparent;
  --ant-btn-border-color-active: transparent;
  display: flex;
  align-items: center;
  width: 100%;
  border: 1px solid transparent !important;
  border-color: transparent !important;
  color: var(--dw-color-text);
  background: transparent;
  box-shadow: none;
  text-align: left;
}

.navigation-item:hover,
.navigation-item:active,
.navigation-item:focus-visible,
.category-item:hover,
.category-item:active,
.category-item:focus-visible,
.settings-button:hover,
.settings-button:active,
.settings-button:focus-visible {
  border-color: transparent !important;
  outline: none;
  box-shadow: none;
}

.navigation-item {
  position: relative;
  justify-content: flex-start;
  gap: 18px;
  height: 55px;
  padding: 0 22px;
  border-radius: 10px;
  font-size: 18px;
  font-weight: 600;
}

.navigation-icon {
  width: 22px;
  color: var(--dw-color-text-secondary);
  font-size: 20px;
  text-align: center;
}

.navigation-item:hover,
.category-item:hover,
.settings-button:hover,
.category-item.active,
.settings-button.active {
  background: var(--dw-color-hover);
}

.navigation-item.active {
  color: var(--dw-color-primary);
  background: var(--dw-color-selected);
}

.navigation-item.active::after {
  position: absolute;
  top: 7px;
  right: 0;
  width: 4px;
  height: 41px;
  content: '';
  border-radius: 5px 0 0 5px;
  background: var(--dw-color-primary);
}

.category-panel {
  flex: 1 1 auto;
  min-height: 0;
  margin-top: 40px;
  padding: 0 14px;
  overflow-y: auto;
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.category-panel::-webkit-scrollbar {
  display: none;
}

.category-heading {
  margin-bottom: 13px;
  color: var(--dw-color-text-secondary);
  font-size: 16px;
}

.category-item {
  justify-content: flex-start;
  gap: 14px;
  height: 45px;
  padding: 0 7px;
  border-radius: 8px;
  font-size: 17px;
}

.category-item i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.settings-button {
  flex: 0 0 50px;
  justify-content: flex-start;
  gap: 17px;
  height: 50px;
  margin-top: 16px;
  padding: 0 15px;
  border-radius: 8px;
  font-size: 17px;
}

.settings-button.active {
  color: var(--dw-color-primary);
}

@media (max-width: 1040px) {
  .sidebar {
    padding: 18px 12px 24px;
  }

  .navigation-item {
    gap: 12px;
    padding: 0 14px;
    font-size: 16px;
  }

  .category-panel {
    margin-top: 26px;
    padding: 0 8px;
  }

  .category-item {
    font-size: 15px;
  }

  .settings-button {
    padding: 0 10px;
    font-size: 15px;
  }
}
</style>
