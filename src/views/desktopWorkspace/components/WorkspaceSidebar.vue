<template>
  <aside class="sidebar">
    <Button
      class="create-button"
      type="primary"
      :auto-insert-space="false"
      aria-label="新建条目"
      @click="emit('create')"
    >
      <PlusOutlined />
      <span>新建</span>
    </Button>
    <nav ref="navigationRef" class="navigation" aria-label="条目导航">
      <div
        class="navigation-indicator"
        :class="{ visible: indicatorVisible, instant: indicatorInstant }"
        :style="indicatorStyle"
        aria-hidden="true"
      />
      <div
        v-for="item in navigationItems"
        :key="item.id"
        :ref="(element) => setNavigationItemRef(item.id, element)"
        class="navigation-item-wrap"
      >
        <Button
          class="navigation-item"
          :class="{ active: isNavigationActive(item.id) }"
          type="text"
          :auto-insert-space="false"
          @click="emit('changeView', item.id)"
        >
          <component
            :is="isNavigationActive(item.id) ? item.activeIcon : item.icon"
            class="navigation-icon"
          />
          <span>{{ item.label }}</span>
        </Button>
      </div>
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
          :title="isCategoryNameTruncated(category.name) ? category.name : undefined"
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
/** 侧边导航：新建、条目查询、分类过滤与设置。 */
import {
  AppstoreFilled,
  AppstoreOutlined,
  CalendarFilled,
  CalendarOutlined,
  ClockCircleFilled,
  ClockCircleOutlined,
  ContainerFilled,
  ContainerOutlined,
  DeleteFilled,
  DeleteOutlined,
  PlusOutlined,
  SettingOutlined,
  StarFilled,
  StarOutlined,
} from '@antdv-next/icons'
import { Button } from 'antdv-next'
import type { Component } from 'vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Category } from '@shared/items'

export type WorkspaceView =
  | 'today'
  | 'all'
  | 'recent'
  | 'favorite'
  | 'archive'
  | 'trash'
  | 'settings'

const props = defineProps<{
  activeView: WorkspaceView
  activeCategoryId: string
  categories: Category[]
}>()
const emit = defineEmits<{
  changeView: [view: WorkspaceView]
  changeCategory: [categoryId: string]
  manageCategories: []
  create: []
}>()

/** 分类名称以统一显示宽度截断：中文占两格，英文占一格。 */
const CATEGORY_NAME_MAX_DISPLAY_WIDTH = 10
const navigationRef = ref<HTMLElement | null>(null)
const navigationItemRefs = new Map<string, HTMLElement>()
const indicatorOffset = ref(0)
const indicatorHeight = ref(40)
const indicatorVisible = ref(false)
/** 从隐藏态恢复时关闭位移动画，避免从旧位置“飞入”造成卡顿感。 */
const indicatorInstant = ref(false)
let navigationResizeObserver: ResizeObserver | undefined
let indicatorUpdateToken = 0

const indicatorStyle = computed(() => ({
  transform: `translateY(${indicatorOffset.value}px)`,
  height: `${indicatorHeight.value}px`,
}))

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

function isNavigationActive(view: Exclude<WorkspaceView, 'settings'>) {
  return props.activeView === view && !props.activeCategoryId
}

function setNavigationItemRef(id: string, element: unknown) {
  if (element instanceof HTMLElement) {
    navigationItemRefs.set(id, element)
    return
  }
  navigationItemRefs.delete(id)
}

/** 根据当前选中项测量指示条位置，实现类似 Tabs 的滑动切换。 */
async function updateNavigationIndicator() {
  const updateToken = ++indicatorUpdateToken
  const navigation = navigationRef.value
  if (!navigation) {
    indicatorVisible.value = false
    return
  }

  const activeItem = navigationItems.find((item) => isNavigationActive(item.id))
  const activeElement = activeItem ? navigationItemRefs.get(activeItem.id) : undefined
  if (!activeElement) {
    indicatorVisible.value = false
    return
  }

  const nextOffset = activeElement.offsetTop
  const nextHeight = activeElement.offsetHeight
  const wasVisible = indicatorVisible.value

  if (!wasVisible) {
    // 从设置页返回时布局会切换：先瞬移到位再淡入，避免与旧位置滑动叠加。
    indicatorInstant.value = true
    indicatorOffset.value = nextOffset
    indicatorHeight.value = nextHeight
    await nextTick()
    if (updateToken !== indicatorUpdateToken) return
    void navigation.offsetHeight
    indicatorInstant.value = false
    indicatorVisible.value = true
    return
  }

  indicatorOffset.value = nextOffset
  indicatorHeight.value = nextHeight
  indicatorVisible.value = true
}

const navigationItems: {
  id: Exclude<WorkspaceView, 'settings'>
  label: string
  icon: Component
  activeIcon: Component
}[] = [
  { id: 'today', label: '今天', icon: CalendarOutlined, activeIcon: CalendarFilled },
  { id: 'all', label: '全部', icon: AppstoreOutlined, activeIcon: AppstoreFilled },
  { id: 'recent', label: '最近', icon: ClockCircleOutlined, activeIcon: ClockCircleFilled },
  { id: 'favorite', label: '收藏', icon: StarOutlined, activeIcon: StarFilled },
  { id: 'archive', label: '归档', icon: ContainerOutlined, activeIcon: ContainerFilled },
  { id: 'trash', label: '回收站', icon: DeleteOutlined, activeIcon: DeleteFilled },
]

watch(
  () => [props.activeView, props.activeCategoryId] as const,
  async () => {
    await nextTick()
    // 离开设置后主区会替换为列表，再等一帧测量，减少布局未稳定时的抖动。
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    await updateNavigationIndicator()
  },
)

onMounted(async () => {
  await nextTick()
  await updateNavigationIndicator()
  if (!navigationRef.value || typeof ResizeObserver === 'undefined') return
  let resizeFrame = 0
  navigationResizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      void updateNavigationIndicator()
    })
  })
  navigationResizeObserver.observe(navigationRef.value)
})

onBeforeUnmount(() => {
  indicatorUpdateToken += 1
  navigationResizeObserver?.disconnect()
  navigationResizeObserver = undefined
})

</script>

<style scoped lang="scss">
.sidebar {
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  padding: 16px 14px 16px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}

.create-button {
  display: inline-flex;
  width: 100%;
  height: 40px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
}

.navigation {
  position: relative;
  display: grid;
  flex: 0 0 auto;
  gap: 4px;
}

.navigation-indicator {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 0;
  border-radius: 10px;
  background: var(--dw-color-primary-soft);
  opacity: 0;
  pointer-events: none;
  transition:
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1),
    height 420ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity var(--dw-motion-standard) ease;
  will-change: transform, height;
}

.navigation-indicator.visible {
  opacity: 1;
}

.navigation-indicator.instant {
  transition: none !important;
}

.navigation-item-wrap {
  position: relative;
  z-index: 1;
  min-width: 0;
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

/* 主导航：贴近设计稿的圆角选中条、图标与文案对齐。 */
.navigation-item {
  justify-content: flex-start;
  gap: 10px;
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  color: var(--dw-color-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  transition: color var(--dw-motion-fast) ease;
}

.navigation-icon {
  display: inline-flex;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  align-items: center;
  justify-content: center;
  color: currentColor;
  font-size: 16px;
}

/* 未选中项悬停：浅色圆角底；选中项由滑动指示条承载底色。 */
.navigation-item:not(.active):hover {
  color: var(--dw-color-text);
  background: var(--dw-color-hover) !important;
}

.category-item:hover,
.settings-button:hover,
.category-item.active,
.settings-button.active {
  background: var(--dw-color-hover);
}

.navigation-item.active,
.navigation-item.active:hover,
.navigation-item.active:active,
.navigation-item.active:focus-visible {
  color: var(--dw-color-primary);
  background: transparent !important;
  font-weight: 600;
}

.navigation-item.active .navigation-icon {
  color: var(--dw-color-primary);
}

.category-panel {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  margin-top: 22px;
  padding: 0 0 0 4px;
  overflow: hidden;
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
  font-weight: 600;
}

.settings-button.active {
  color: var(--dw-color-primary);
}

@media (max-width: 1040px) {
  .sidebar {
    padding: 14px 12px 14px;
  }

  .create-button {
    height: 38px;
    margin-bottom: 12px;
  }

  .navigation-item {
    padding: 0 10px;
    font-size: 14px;
  }

  .category-panel {
    margin-top: 18px;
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
