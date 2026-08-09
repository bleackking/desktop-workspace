<template>
  <main
    class="pinned-screenshot"
    :class="{ 'toolbar-hidden': pin?.hideToolbar }"
  >
    <div
      v-if="pin"
      class="image-stage"
      title="滚轮缩放，Ctrl/Command + 滚轮调整透明度，双击隐藏"
      @wheel.prevent="handleWheel"
      @dblclick="hidePin"
      @contextmenu.prevent.stop="openContextMenu"
    >
      <img
        :src="pin.imageDataUrl"
        :style="imageStyle"
        alt="固定在桌面上的截图"
        draggable="false"
      />
    </div>
    <div v-else class="loading-state">正在载入截图…</div>

    <div
      v-if="pin"
      class="pin-toolbar"
      aria-label="贴图工具栏"
      @dblclick.stop
      @contextmenu.prevent.stop
    >
      <span class="drag-handle" title="拖动贴图">⋮⋮</span>
      <button type="button" title="缩小（滚轮向下）" @click="zoomPin('out')">−</button>
      <button type="button" title="放大（滚轮向上）" @click="zoomPin('in')">＋</button>
      <button type="button" title="降低透明度" @click="changeOpacity(-0.1)">◐</button>
      <span class="opacity-label">{{ Math.round(pin.opacity * 100) }}%</span>
      <button type="button" title="提高透明度" @click="changeOpacity(0.1)">◑</button>
      <button
        type="button"
        title="顺时针旋转"
        @click="transformPin('rotate-clockwise')"
      >
        ↻
      </button>
      <button type="button" title="水平翻转" @click="transformPin('flip-horizontal')">↔</button>
      <button type="button" title="垂直翻转" @click="transformPin('flip-vertical')">↕</button>
      <button
        type="button"
        title="开启鼠标穿透，可从托盘或程序坞菜单恢复"
        @click="enableClickThrough"
      >
        ◎
      </button>
      <button type="button" class="close-button" title="关闭贴图" @click="closePin">×</button>
    </div>

    <div
      v-if="pin && contextMenu"
      class="pin-context-menu"
      :style="contextMenuStyle"
      role="menu"
      @pointerdown.stop
      @contextmenu.prevent.stop
    >
      <button type="button" role="menuitem" @click="handleMenuZoom('in')">放大</button>
      <button type="button" role="menuitem" @click="handleMenuZoom('out')">缩小</button>
      <button
        type="button"
        role="menuitem"
        @click="handleMenuTransform('rotate-counterclockwise')"
      >
        逆时针旋转
      </button>
      <button
        type="button"
        role="menuitem"
        @click="handleMenuTransform('rotate-clockwise')"
      >
        顺时针旋转
      </button>
      <button
        type="button"
        role="menuitem"
        @click="handleMenuTransform('flip-horizontal')"
      >
        水平翻转
      </button>
      <button
        type="button"
        role="menuitem"
        @click="handleMenuTransform('flip-vertical')"
      >
        垂直翻转
      </button>
      <button type="button" role="menuitem" @click="handleMenuTransform('reset')">
        重置旋转与翻转
      </button>
      <span class="menu-divider" />
      <button type="button" role="menuitem" @click="hidePin">隐藏贴图</button>
      <button type="button" role="menuitem" @click="enableClickThrough">鼠标穿透</button>
      <button type="button" class="danger-item" role="menuitem" @click="closePin">
        关闭贴图
      </button>
    </div>
  </main>
</template>

<script setup lang="ts">
/** 始终置顶的截图参考窗口，负责缩放、透明度、变换、隐藏与鼠标穿透交互。 */
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
} from 'vue'
import type {
  PinnedScreenshotTransformAction,
  PinnedScreenshotView,
  PinnedScreenshotZoomDirection,
} from '@shared/screenshot'

interface ContextMenuPosition {
  x: number
  y: number
}

const pinId = new URLSearchParams(window.location.search).get('pinId') ?? ''
const pin = ref<PinnedScreenshotView>()
const contextMenu = ref<ContextMenuPosition>()
const windowSize = ref({ width: window.innerWidth, height: window.innerHeight })

let wheelAnimationFrame: number | undefined
let wheelDelta = 0
let wheelAdjustsOpacity = false

const imageStyle = computed<CSSProperties>(() => {
  const value = pin.value
  if (!value) return {}
  const isQuarterTurn = value.rotation === 90 || value.rotation === 270
  return {
    width: isQuarterTurn ? `${windowSize.value.height}px` : '100%',
    height: isQuarterTurn ? `${windowSize.value.width}px` : '100%',
    transform: [
      'translate(-50%, -50%)',
      `rotate(${value.rotation}deg)`,
      `scale(${value.flipHorizontal ? -1 : 1}, ${value.flipVertical ? -1 : 1})`,
    ].join(' '),
  }
})

const contextMenuStyle = computed<CSSProperties>(() => {
  const value = contextMenu.value
  if (!value) return {}
  const menuWidth = 176
  const menuHeight = 360
  return {
    left: `${Math.max(8, Math.min(window.innerWidth - menuWidth - 8, value.x))}px`,
    top: `${Math.max(8, Math.min(window.innerHeight - menuHeight - 8, value.y))}px`,
  }
})

function clampOpacity(value: number) {
  return Math.min(1, Math.max(0.1, Math.round(value * 20) / 20))
}

async function changeOpacity(delta: number) {
  if (!pin.value) return
  const opacity = clampOpacity(pin.value.opacity + delta)
  pin.value = { ...pin.value, opacity }
  try {
    await window.desktopWorkspace.screenshot.setPinOpacity(pin.value.pinId, opacity)
  } catch {
    // 窗口可能已由主进程关闭，无需在短生命周期贴图中追加错误弹窗。
  }
}

async function zoomPin(direction: PinnedScreenshotZoomDirection) {
  if (!pin.value) return
  try {
    pin.value = await window.desktopWorkspace.screenshot.zoomPin(pin.value.pinId, direction)
  } catch {
    // 缩放失败时保留当前窗口，用户仍可通过工具栏重试或关闭。
  }
}

async function transformPin(action: PinnedScreenshotTransformAction) {
  if (!pin.value) return
  try {
    pin.value = await window.desktopWorkspace.screenshot.transformPin(pin.value.pinId, action)
  } catch {
    // 变换失败不改变原始截图数据，保持当前可见状态即可。
  }
}

function handleWheel(event: WheelEvent) {
  wheelDelta += event.deltaY
  wheelAdjustsOpacity = event.ctrlKey || event.metaKey
  if (wheelAnimationFrame !== undefined) return
  wheelAnimationFrame = window.requestAnimationFrame(() => {
    const direction = wheelDelta < 0 ? 1 : -1
    wheelDelta = 0
    wheelAnimationFrame = undefined
    if (wheelAdjustsOpacity) {
      void changeOpacity(direction * 0.05)
      return
    }
    void zoomPin(direction > 0 ? 'in' : 'out')
  })
}

function openContextMenu(event: MouseEvent) {
  contextMenu.value = { x: event.clientX, y: event.clientY }
}

function closeContextMenu() {
  contextMenu.value = undefined
}

function handleMenuZoom(direction: PinnedScreenshotZoomDirection) {
  closeContextMenu()
  void zoomPin(direction)
}

function handleMenuTransform(action: PinnedScreenshotTransformAction) {
  closeContextMenu()
  void transformPin(action)
}

async function enableClickThrough() {
  if (!pin.value) return
  closeContextMenu()
  try {
    pin.value = await window.desktopWorkspace.screenshot.setPinClickThrough(
      pin.value.pinId,
      true,
    )
  } catch {
    // 穿透未开启时保留正常交互，不向截图内容叠加错误信息。
  }
}

function hidePin() {
  if (!pin.value) return
  closeContextMenu()
  void window.desktopWorkspace.screenshot.hidePin(pin.value.pinId).catch(() => undefined)
}

function closePin() {
  if (!pin.value) return
  closeContextMenu()
  void window.desktopWorkspace.screenshot.closePin(pin.value.pinId).catch(() => undefined)
}

function updateWindowSize() {
  windowSize.value = { width: window.innerWidth, height: window.innerHeight }
}

function handleKeyboard(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !contextMenu.value) return
  event.preventDefault()
  closeContextMenu()
}

onMounted(async () => {
  window.addEventListener('resize', updateWindowSize)
  window.addEventListener('pointerdown', closeContextMenu)
  window.addEventListener('keydown', handleKeyboard)
  if (!pinId) return
  try {
    pin.value = await window.desktopWorkspace.screenshot.getPin(pinId)
  } catch {
    window.close()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateWindowSize)
  window.removeEventListener('pointerdown', closeContextMenu)
  window.removeEventListener('keydown', handleKeyboard)
  if (wheelAnimationFrame !== undefined) window.cancelAnimationFrame(wheelAnimationFrame)
})
</script>

<style scoped lang="scss">
.pinned-screenshot {
  position: fixed;
  inset: 0;
  overflow: hidden;
  border: 1px solid rgb(255 255 255 / 72%);
  border-radius: 8px;
  background: #111827;
  box-shadow: 0 12px 38px rgb(15 23 42 / 38%);
  -webkit-app-region: no-drag;
}

.image-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  user-select: none;
}

.image-stage img {
  position: absolute;
  top: 50%;
  left: 50%;
  display: block;
  object-fit: contain;
  pointer-events: none;
  transform-origin: center;
  user-select: none;
}

.loading-state {
  display: grid;
  height: 100%;
  place-items: center;
  color: #e2e8f0;
  font-size: 13px;
}

.pin-toolbar {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  max-width: calc(100% - 16px);
  height: 34px;
  align-items: center;
  gap: 3px;
  overflow-x: auto;
  padding: 3px 5px;
  border: 1px solid rgb(255 255 255 / 42%);
  border-radius: 9px;
  color: #f8fafc;
  background: rgb(15 23 42 / 76%);
  box-shadow: 0 8px 24px rgb(15 23 42 / 28%);
  backdrop-filter: blur(12px);
  opacity: 1;
  scrollbar-width: none;
  transition: opacity 160ms ease;
  -webkit-app-region: no-drag;
}

.pin-toolbar::-webkit-scrollbar {
  display: none;
}

.toolbar-hidden .pin-toolbar {
  pointer-events: none;
  opacity: 0;
}

.toolbar-hidden:hover .pin-toolbar,
.toolbar-hidden:focus-within .pin-toolbar {
  pointer-events: auto;
  opacity: 1;
}

.drag-handle {
  padding: 7px 6px;
  color: #cbd5e1;
  cursor: move;
  letter-spacing: -2px;
  -webkit-app-region: drag;
}

.pin-toolbar button {
  display: grid;
  width: 27px;
  min-width: 27px;
  height: 27px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: 500 16px/1 sans-serif;
  place-items: center;
}

.pin-toolbar button:hover {
  background: rgb(255 255 255 / 16%);
}

.pin-toolbar .close-button:hover {
  background: #ef4444;
}

.opacity-label {
  min-width: 37px;
  font: 500 11px/1 Consolas, monospace;
  text-align: center;
}

.pin-context-menu {
  position: absolute;
  z-index: 20;
  display: flex;
  width: 176px;
  max-height: calc(100% - 16px);
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid rgb(255 255 255 / 34%);
  border-radius: 10px;
  color: #f8fafc;
  background: rgb(15 23 42 / 94%);
  box-shadow: 0 14px 36px rgb(15 23 42 / 38%);
  backdrop-filter: blur(16px);
  -webkit-app-region: no-drag;
}

.pin-context-menu button {
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  text-align: left;
}

.pin-context-menu button:hover {
  background: rgb(255 255 255 / 14%);
}

.pin-context-menu .danger-item:hover {
  background: #dc2626;
}

.menu-divider {
  height: 1px;
  margin: 4px 2px;
  background: rgb(255 255 255 / 18%);
}
</style>
