<template>
  <main class="pinned-screenshot" :class="{ dragging: isDragging }">
    <div
      v-if="pin"
      class="image-stage"
      title="左键拖动，滚轮调整大小，Ctrl + 滚轮调整透明度，双击隐藏"
      @pointerdown="startPinDrag"
      @pointermove="updatePinDrag"
      @pointerup="finishPinDrag"
      @pointercancel="finishPinDrag"
      @wheel="handleWheel"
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
      v-if="adjustmentFeedback"
      class="adjustment-feedback"
      role="status"
      aria-live="polite"
    >
      {{ adjustmentFeedback.label }} {{ adjustmentFeedback.value }}%
    </div>

    <div
      v-if="pin && contextMenu"
      class="pin-context-menu"
      :style="contextMenuStyle"
      role="menu"
      @pointerdown.stop
      @contextmenu.prevent.stop
    >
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
/** 始终置顶的截图参考窗口，负责拖动、组合键调整、变换、右键菜单与可见状态。 */
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
} from 'vue'
import type {
  PinnedScreenshotMovePhase,
  PinnedScreenshotTransformAction,
  PinnedScreenshotView,
  PinnedScreenshotZoomDirection,
} from '@shared/screenshot'

interface ContextMenuPosition {
  x: number
  y: number
}

interface PinDragState {
  pointerId: number
}

interface PinAdjustmentFeedback {
  label: '大小' | '透明度'
  value: number
}

type PinWheelAction = 'opacity' | 'size'

const PIN_SHADOW_MARGIN = 8
const PIN_SHADOW_SIZE = PIN_SHADOW_MARGIN * 2
const pinId = new URLSearchParams(window.location.search).get('pinId') ?? ''
const pin = ref<PinnedScreenshotView>()
const contextMenu = ref<ContextMenuPosition>()
const windowSize = ref({ width: window.innerWidth, height: window.innerHeight })
const isDragging = ref(false)
const adjustmentFeedback = ref<PinAdjustmentFeedback>()

let wheelAnimationFrame: number | undefined
let wheelDelta = 0
let wheelAction: PinWheelAction | undefined
let pinDragState: PinDragState | undefined
let pinMoveAnimationFrame: number | undefined
let pinMoveInFlight = false
let pendingPinMovePhase: PinnedScreenshotMovePhase | undefined
let adjustmentFeedbackTimer: number | undefined

const imageStyle = computed<CSSProperties>(() => {
  const value = pin.value
  if (!value) return {}
  const hasTransform =
    value.rotation !== 0 || value.flipHorizontal || value.flipVertical
  const renderScale = value.baseRenderScale * value.scale
  return {
    top: hasTransform ? '50%' : '0',
    left: hasTransform ? '50%' : '0',
    width: `${value.renderSize.width * value.scale}px`,
    height: `${value.renderSize.height * value.scale}px`,
    imageRendering:
      Math.abs(renderScale - 1) < 0.001 ? 'auto' : 'pixelated',
    opacity: value.opacity,
    transform: hasTransform
      ? [
          'translate(-50%, -50%)',
          `rotate(${value.rotation}deg)`,
          `scale(${value.flipHorizontal ? -1 : 1}, ${value.flipVertical ? -1 : 1})`,
        ].join(' ')
      : 'none',
  }
})

const contextMenuStyle = computed<CSSProperties>(() => {
  const value = contextMenu.value
  if (!value) return {}
  const menuWidth = 176
  const menuHeight = 300
  const contentWidth = window.innerWidth - PIN_SHADOW_SIZE
  const contentHeight = window.innerHeight - PIN_SHADOW_SIZE
  return {
    left: `${Math.max(8, Math.min(contentWidth - menuWidth - 8, value.x))}px`,
    top: `${Math.max(8, Math.min(contentHeight - menuHeight - 8, value.y))}px`,
  }
})

function clampOpacity(value: number) {
  return Math.min(1, Math.max(0.1, Math.round(value * 20) / 20))
}

function showAdjustmentFeedback(type: PinWheelAction) {
  if (!pin.value) return
  adjustmentFeedback.value = {
    label: type === 'opacity' ? '透明度' : '大小',
    value:
      type === 'opacity'
        ? Math.round(pin.value.opacity * 100)
        : Math.round(pin.value.scale * 100),
  }
  if (adjustmentFeedbackTimer !== undefined) {
    window.clearTimeout(adjustmentFeedbackTimer)
  }
  adjustmentFeedbackTimer = window.setTimeout(() => {
    adjustmentFeedback.value = undefined
    adjustmentFeedbackTimer = undefined
  }, 900)
}

async function changeOpacity(delta: number) {
  if (!pin.value) return
  const opacity = clampOpacity(pin.value.opacity + delta)
  pin.value = { ...pin.value, opacity }
  showAdjustmentFeedback('opacity')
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
    showAdjustmentFeedback('size')
  } catch {
    // 缩放失败时保留当前窗口，用户仍可通过组合键重试或右键关闭。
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
  if (isDragging.value) return
  const action: PinWheelAction = event.ctrlKey ? 'opacity' : 'size'
  event.preventDefault()
  if (wheelAction && wheelAction !== action) wheelDelta = 0
  wheelDelta += event.deltaY
  wheelAction = action
  if (wheelAnimationFrame !== undefined) return
  wheelAnimationFrame = window.requestAnimationFrame(() => {
    const direction = wheelDelta < 0 ? 1 : -1
    const resolvedAction = wheelAction
    wheelDelta = 0
    wheelAction = undefined
    wheelAnimationFrame = undefined
    if (resolvedAction === 'opacity') {
      void changeOpacity(direction * 0.05)
      return
    }
    if (resolvedAction === 'size') {
      void zoomPin(direction > 0 ? 'in' : 'out')
    }
  })
}

function schedulePinMove() {
  if (pinMoveAnimationFrame !== undefined) return
  pinMoveAnimationFrame = window.requestAnimationFrame(() => {
    pinMoveAnimationFrame = undefined
    queuePinMove('update')
  })
}

function queuePinMove(phase: PinnedScreenshotMovePhase) {
  const value = pin.value
  if (!value) return
  if (pinMoveInFlight) {
    if (phase === 'end' || pendingPinMovePhase !== 'end') {
      pendingPinMovePhase = phase
    }
    return
  }
  pinMoveInFlight = true
  void window.desktopWorkspace.screenshot
    .movePin(value.pinId, phase)
    .catch(() => {
      // 移动失败时结束当前拖动，避免窗口关闭后继续发送位置更新。
      pinDragState = undefined
      isDragging.value = false
    })
    .finally(() => {
      pinMoveInFlight = false
      const pendingPhase = pendingPinMovePhase
      pendingPinMovePhase = undefined
      if (pendingPhase) queuePinMove(pendingPhase)
    })
}

function startPinDrag(event: PointerEvent) {
  if (event.button !== 0 || !pin.value) return
  event.preventDefault()
  closeContextMenu()
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  pinDragState = {
    pointerId: event.pointerId,
  }
  isDragging.value = true
  queuePinMove('start')
}

function updatePinDrag(event: PointerEvent) {
  const state = pinDragState
  if (!state || state.pointerId !== event.pointerId) return
  schedulePinMove()
}

function finishPinDrag(event: PointerEvent) {
  const state = pinDragState
  if (!state || state.pointerId !== event.pointerId) return
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) {
    target.releasePointerCapture(event.pointerId)
  }
  pinDragState = undefined
  isDragging.value = false
  if (pinMoveAnimationFrame !== undefined) {
    window.cancelAnimationFrame(pinMoveAnimationFrame)
    pinMoveAnimationFrame = undefined
  }
  queuePinMove('end')
}

function openContextMenu(event: MouseEvent) {
  contextMenu.value = {
    x: event.clientX - PIN_SHADOW_MARGIN,
    y: event.clientY - PIN_SHADOW_MARGIN,
  }
}

function closeContextMenu() {
  contextMenu.value = undefined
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
  // 贴图拖动只允许改变位置，忽略系统移动窗口时可能产生的伪尺寸事件。
  if (isDragging.value) return
  const nextSize = { width: window.innerWidth, height: window.innerHeight }
  if (
    nextSize.width === windowSize.value.width &&
    nextSize.height === windowSize.value.height
  ) {
    return
  }
  windowSize.value = nextSize
  const value = pin.value
  if (!value) return
  const isQuarterTurn = value.rotation === 90 || value.rotation === 270
  const baseWidth = isQuarterTurn ? value.renderSize.height : value.renderSize.width
  const baseHeight = isQuarterTurn ? value.renderSize.width : value.renderSize.height
  const contentWidth = Math.max(1, nextSize.width - PIN_SHADOW_SIZE)
  const contentHeight = Math.max(1, nextSize.height - PIN_SHADOW_SIZE)
  const expectedWidth = Math.ceil(baseWidth * value.scale) + PIN_SHADOW_SIZE
  const expectedHeight = Math.ceil(baseHeight * value.scale) + PIN_SHADOW_SIZE
  if (nextSize.width === expectedWidth && nextSize.height === expectedHeight) return
  const scale = Math.sqrt(
    (contentWidth * contentHeight) / (baseWidth * baseHeight),
  )
  pin.value = { ...value, scale: Math.min(10, Math.max(0.1, scale)) }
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
  pendingPinMovePhase = undefined
  pinDragState = undefined
  if (wheelAnimationFrame !== undefined) window.cancelAnimationFrame(wheelAnimationFrame)
  if (pinMoveAnimationFrame !== undefined) {
    window.cancelAnimationFrame(pinMoveAnimationFrame)
  }
  if (adjustmentFeedbackTimer !== undefined) {
    window.clearTimeout(adjustmentFeedbackTimer)
  }
})
</script>

<style scoped lang="scss">
.pinned-screenshot {
  position: fixed;
  inset: 8px;
  overflow: visible;
  background: transparent;
  box-shadow: 0 2px 6px rgb(15 23 42 / 26%);
  -webkit-app-region: no-drag;
}

.image-stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.pinned-screenshot.dragging .image-stage {
  cursor: grabbing;
}

.image-stage img {
  position: absolute;
  display: block;
  object-fit: fill;
  pointer-events: none;
  transform-origin: center;
  user-select: none;
}

.adjustment-feedback {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 15;
  padding: 5px 8px;
  border-radius: 5px;
  color: #fff;
  background: rgb(15 23 42 / 82%);
  box-shadow: 0 4px 12px rgb(15 23 42 / 24%);
  pointer-events: none;
  font: 500 12px/1.2 Consolas, monospace;
}

.loading-state {
  display: grid;
  height: 100%;
  place-items: center;
  color: #e2e8f0;
  font-size: 13px;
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
