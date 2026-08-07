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
      <div class="category-heading">
        <span>分类</span>
        <Button
          class="category-manage-button"
          type="text"
          :auto-insert-space="false"
          aria-label="分类管理"
          @click="emit('manageCategories')"
        >
          <PlusOutlined />
        </Button>
      </div>
      <div v-subtle-scrollbar class="category-list dw-scrollable">
        <Button
          v-for="category in categories"
          :key="category.id"
          class="category-item"
          :class="{ active: activeCategoryId === category.id }"
          type="text"
          :auto-insert-space="false"
          @click="emit('changeCategory', category.id)"
        >
          <span class="category-content">
            <i :style="{ background: category.color }"></i>
            <span class="category-name">{{ getCategoryDisplayName(category.name) }}</span>
            <span class="category-count">{{ category.itemCount }}</span>
          </span>
        </Button>
      </div>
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

<script setup lang="ts">
/** 侧边导航：提供条目查询、分类过滤与设置入口。 */
import {
  AppstoreOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  InboxOutlined,
  PlusOutlined,
  SettingOutlined,
  StarOutlined,
} from '@antdv-next/icons'
import { Button } from 'antdv-next'
import type { Component } from 'vue'
import type { Category } from '@shared/items'

export type WorkspaceView = 'today' | 'all' | 'recent' | 'favorite' | 'archive' | 'settings'

defineProps<{
  activeView: WorkspaceView
  activeCategoryId: string
  categories: Category[]
}>()
const emit = defineEmits<{
  changeView: [view: WorkspaceView]
  changeCategory: [categoryId: string]
  manageCategories: []
}>()

/** 分类名称以统一显示宽度截断：中文占两格，英文占一格。 */
const CATEGORY_NAME_MAX_DISPLAY_WIDTH = 10

function getCategoryNameDisplayWidth(character: string): number {
  return /[\u3400-\u9fff\uf900-\ufaff]/u.test(character) ? 2 : 1
}

function isCategoryNameTruncated(name: string): boolean {
  return (
    Array.from(name).reduce(
      (displayWidth, character) => displayWidth + getCategoryNameDisplayWidth(character),
      0,
    ) > CATEGORY_NAME_MAX_DISPLAY_WIDTH
  )
}

function getCategoryDisplayName(name: string): string {
  let displayWidth = 0
  const visibleCharacters = Array.from(name).filter((character) => {
    displayWidth += getCategoryNameDisplayWidth(character)
    return displayWidth <= CATEGORY_NAME_MAX_DISPLAY_WIDTH
  })

  return isCategoryNameTruncated(name) ? `${visibleCharacters.join('')}…` : name
}
const navigationItems: {
  id: Exclude<WorkspaceView, 'settings'>
  label: string
  icon: Component
}[] = [
  { id: 'today', label: '今天', icon: CalendarOutlined },
  { id: 'all', label: '全部', icon: AppstoreOutlined },
  { id: 'recent', label: '最近', icon: ClockCircleOutlined },
  { id: 'favorite', label: '收藏', icon: StarOutlined },
  { id: 'archive', label: '归档', icon: InboxOutlined },
]
</script>

<style scoped lang="scss">
.sidebar {
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  padding: 18px 14px 20px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}

.navigation {
  display: grid;
  flex: 0 0 auto;
  gap: 4px;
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
  gap: 12px;
  height: 46px;
  padding: 0 13px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
}

.navigation-icon {
  width: 20px;
  color: var(--dw-color-text-secondary);
  font-size: 18px;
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
  top: 8px;
  right: 0;
  width: 3px;
  height: 30px;
  content: '';
  border-radius: 5px 0 0 5px;
  background: var(--dw-color-primary);
}

.category-panel {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  margin-top: 28px;
  padding: 0 0 0 9px;
}

.category-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  padding: 0 4px 0 8px;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
}

/* “+”入口：替代原“分类管理”按钮，点击后仍打开分类管理窗口 */
.category-manage-button {
  display: flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none !important;
  border-radius: 6px;
  color: var(--dw-color-primary);
  font-size: 15px;
  box-shadow: none;
}

.category-manage-button:hover,
.category-manage-button:active,
.category-manage-button:focus-visible {
  outline: none;
  background: var(--dw-color-hover);
  box-shadow: none;
}

/* 负外边距让列表右缘贴近侧栏边缘，使悬浮滚动条靠右显示；padding 预留滑块空间避免遮挡内容 */
.category-list {
  min-height: 0;
  flex: 1 1 auto;
  margin-right: -8px;
  padding-right: 8px;
  overflow-y: auto;
}

.category-item {
  justify-content: flex-start;
  height: 38px;
  padding: 0 4px 0 8px;
  border-radius: 8px;
  font-size: 14px;
}

.category-content {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 11px;
}

.category-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 分类条目数量：纯数字展示 */
.category-count {
  flex: 0 0 auto;
  margin-right: 8px;
  margin-left: auto;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.category-item i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.settings-button {
  flex: 0 0 44px;
  justify-content: flex-start;
  gap: 12px;
  height: 44px;
  margin-top: 12px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 14px;
}

.settings-button.active {
  color: var(--dw-color-primary);
}

@media (max-width: 1040px) {
  .sidebar {
    padding: 16px 12px 18px;
  }

  .navigation-item {
    padding: 0 12px;
    font-size: 14px;
  }

  .category-panel {
    margin-top: 24px;
  }

  .category-item {
    font-size: 14px;
  }

  .settings-button {
    padding: 0 12px;
    font-size: 14px;
  }
}
</style>
