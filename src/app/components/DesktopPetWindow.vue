<template>
  <main
    :class="['desktop-pet', { dragging: isDragging }]"
    aria-label="桌面宠物"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerUp"
    @pointercancel="handlePointerCancel"
  >
    <div class="pet-sprite-stage" aria-hidden="true">
      <div
        v-if="previousFrame"
        :class="['pet-sprite', 'pet-sprite-previous', { 'is-fading': isFrameTransitioning }]"
        :style="previousSpriteStyle"
      />
      <div class="pet-sprite pet-sprite-current" :style="spriteStyle" />
    </div>
    <button
      v-if="isReminderVisible"
      class="reminder-bubble"
      type="button"
      @pointerdown.stop
      @click.stop="requestOpenToday"
    >
      有新的提醒
    </button>
  </main>
</template>

<script setup lang="ts">
/**
 * 独立桌面宠物窗口。
 * 动画、随机互动和气泡均在渲染层完成，拖拽与主窗口导航继续通过最小 IPC 交给主进程。
 */
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
} from 'vue'
import {
  desktopPetAmbientActions,
  desktopPetInteractiveActions,
  type DesktopPetAction,
} from '@shared/desktopPet'
import { desktopPetAnimations } from './desktopPet/animationCatalog'

/** 受控帧序列以舒缓节奏播放，避免生成素材的姿态差异造成跳变。 */
const FRAME_DURATION = 360
const FRAME_CROSSFADE_DURATION = 90
const DRAG_THRESHOLD = 8
const AMBIENT_DELAY = 2 * 60 * 1000
const AMBIENT_RETRY_DELAY = 30 * 1000
const REMINDER_BUBBLE_DURATION = 8 * 1000

interface PetDragState {
  pointerId: number
  startX: number
  startY: number
  hasMoved: boolean
}

interface PetFrame {
  action: DesktopPetAction
  index: number
}

const activeAction = ref<DesktopPetAction>('idle')
const frameIndex = ref(0)
const previousFrame = ref<PetFrame | null>(null)
const isDragging = ref(false)
const isReminderVisible = ref(false)
const isFrameTransitioning = ref(false)
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const prefersReducedMotion = ref(reducedMotionQuery.matches)
const activeAnimation = computed(() => desktopPetAnimations[activeAction.value])

let dragState: PetDragState | undefined
let frameTimer: number | undefined
let frameTransitionTimer: number | undefined
let frameTransitionAnimationFrame: number | undefined
let ambientTimer: number | undefined
let reminderTimer: number | undefined
let moveAnimationFrame: number | undefined
let isPetMoveInFlight = false
let pendingMovePhase: 'update' | 'end' | undefined
let removeActionListener: (() => void) | undefined
let lastAmbientAction: DesktopPetAction | undefined
let ambientActionQueue: DesktopPetAction[] = []
let activeRepeatCount = desktopPetAnimations.idle.repeatCount

function createSpriteStyle(action: DesktopPetAction, index: number): CSSProperties {
  const animation = desktopPetAnimations[action]
  const column = index % animation.columns
  const row = Math.floor(index / animation.columns)
  const horizontalPosition =
    animation.columns === 1 ? 0 : (column / (animation.columns - 1)) * 100
  const verticalPosition = animation.rows === 1 ? 0 : (row / (animation.rows - 1)) * 100
  return {
    backgroundImage: `url("${animation.source}")`,
    backgroundPosition: `${horizontalPosition}% ${verticalPosition}%`,
    backgroundSize: `${animation.columns * 100}% ${animation.rows * 100}%`,
  }
}

const spriteStyle = computed<CSSProperties>(() =>
  createSpriteStyle(activeAction.value, frameIndex.value),
)
const previousSpriteStyle = computed<CSSProperties>(() => {
  const frame = previousFrame.value
  return frame ? createSpriteStyle(frame.action, frame.index) : {}
})

function clearFrameTimer() {
  if (frameTimer === undefined) return
  window.clearTimeout(frameTimer)
  frameTimer = undefined
}

function clearFrameTransition() {
  if (frameTransitionTimer !== undefined) {
    window.clearTimeout(frameTransitionTimer)
    frameTransitionTimer = undefined
  }
  if (frameTransitionAnimationFrame !== undefined) {
    window.cancelAnimationFrame(frameTransitionAnimationFrame)
    frameTransitionAnimationFrame = undefined
  }
  previousFrame.value = null
  isFrameTransitioning.value = false
}

/** 按需保留上一帧并短暂淡出，仅用于动作切换，避免相邻姿态叠加。 */
function transitionToFrame(action: DesktopPetAction, index: number, shouldCrossfade: boolean) {
  const currentFrame: PetFrame = {
    action: activeAction.value,
    index: frameIndex.value,
  }
  clearFrameTransition()
  activeAction.value = action
  frameIndex.value = index
  if (!shouldCrossfade) return

  previousFrame.value = currentFrame
  frameTransitionAnimationFrame = window.requestAnimationFrame(() => {
    frameTransitionAnimationFrame = undefined
    isFrameTransitioning.value = true
  })
  frameTransitionTimer = window.setTimeout(() => {
    frameTransitionTimer = undefined
    previousFrame.value = null
    isFrameTransitioning.value = false
  }, FRAME_CROSSFADE_DURATION)
}

function clearAmbientTimer() {
  if (ambientTimer === undefined) return
  window.clearTimeout(ambientTimer)
  ambientTimer = undefined
}

function resolveRandomAction(actions: readonly DesktopPetAction[]) {
  const index = Math.floor(Math.random() * actions.length)
  return actions[index] ?? 'idle'
}

/**
 * 每轮随机打乱日常动作，并避免与上一轮末尾动作重复，
 * 让长期驻留时能轮换不同的轻缓动作。
 */
function createAmbientActionQueue() {
  const actions = [...desktopPetAmbientActions]
  for (let currentIndex = actions.length - 1; currentIndex > 0; currentIndex -= 1) {
    const randomIndex = Math.floor(Math.random() * (currentIndex + 1))
    const currentAction = actions[currentIndex]
    const randomAction = actions[randomIndex]
    if (!currentAction || !randomAction) continue
    actions[currentIndex] = randomAction
    actions[randomIndex] = currentAction
  }
  if (actions.length > 1 && actions[0] === lastAmbientAction) {
    const firstAction = actions[0]
    const nextAction = actions[1]
    if (firstAction && nextAction) {
      actions[0] = nextAction
      actions[1] = firstAction
    }
  }
  return actions
}

/** 日常动作按打乱后的队列依次播放，避免短时间内反复看到同一动作。 */
function resolveAmbientAction() {
  if (ambientActionQueue.length === 0) ambientActionQueue = createAmbientActionQueue()
  const action = ambientActionQueue.shift() ?? 'idle'
  lastAmbientAction = action
  return action
}

/** 非待机动作播放完毕后回到待机，防止桌面宠物长期停留在临时状态。 */
function playAction(
  action: DesktopPetAction,
  repeatCount = desktopPetAnimations[action].repeatCount,
) {
  clearFrameTimer()
  if (action !== 'idle') clearAmbientTimer()
  const nextAction = prefersReducedMotion.value ? 'idle' : action
  activeRepeatCount = prefersReducedMotion.value
    ? desktopPetAnimations.idle.repeatCount
    : repeatCount
  const firstFrame = desktopPetAnimations[nextAction].frameOrder[0] ?? 0
  transitionToFrame(
    nextAction,
    firstFrame,
    !prefersReducedMotion.value &&
      (activeAction.value !== nextAction || frameIndex.value !== firstFrame),
  )
  if (prefersReducedMotion.value) return
  scheduleNextFrame(0)
}

function scheduleNextFrame(renderedFrameCount: number) {
  const animation = activeAnimation.value
  frameTimer = window.setTimeout(() => {
    const nextFrameCount = renderedFrameCount + 1
    const totalFrameCount = animation.frameOrder.length * activeRepeatCount
    if (nextFrameCount >= totalFrameCount) {
      if (activeAction.value !== 'idle') {
        playAction('idle')
        scheduleAmbientAction()
      }
      else {
        transitionToFrame('idle', 0, false)
        scheduleNextFrame(0)
      }
      return
    }
    const nextFrame = animation.frameOrder[nextFrameCount % animation.frameOrder.length] ?? 0
    transitionToFrame(activeAction.value, nextFrame, false)
    scheduleNextFrame(nextFrameCount)
  }, FRAME_DURATION)
}

function scheduleAmbientAction(retryDelay?: number) {
  clearAmbientTimer()
  if (prefersReducedMotion.value) return
  const delay = retryDelay ?? AMBIENT_DELAY
  ambientTimer = window.setTimeout(() => {
    ambientTimer = undefined
    if (activeAction.value !== 'idle' || isDragging.value || isReminderVisible.value) {
      scheduleAmbientAction(AMBIENT_RETRY_DELAY)
      return
    }
    // 日常动作只播放一轮，缩短动作持续时间并更快回到安静待机。
    playAction(resolveAmbientAction(), 1)
  }, delay)
}

function queuePetMove(phase: 'start' | 'update' | 'end') {
  if (isPetMoveInFlight) {
    if (phase === 'end' || pendingMovePhase !== 'end') {
      pendingMovePhase = phase === 'start' ? 'update' : phase
    }
    return
  }
  isPetMoveInFlight = true
  void window.desktopWorkspace.desktopPet
    .move(phase)
    .catch(() => {
      dragState = undefined
      isDragging.value = false
    })
    .finally(() => {
      isPetMoveInFlight = false
      const pendingPhase = pendingMovePhase
      pendingMovePhase = undefined
      if (pendingPhase) queuePetMove(pendingPhase)
    })
}

function schedulePetMove() {
  if (moveAnimationFrame !== undefined) return
  moveAnimationFrame = window.requestAnimationFrame(() => {
    moveAnimationFrame = undefined
    queuePetMove('update')
  })
}

function handlePointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  dragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    hasMoved: false,
  }
  isDragging.value = true
  queuePetMove('start')
}

function handlePointerMove(event: PointerEvent) {
  const state = dragState
  if (!state || state.pointerId !== event.pointerId) return
  const distance = Math.hypot(event.clientX - state.startX, event.clientY - state.startY)
  if (distance >= DRAG_THRESHOLD) state.hasMoved = true
  if (state.hasMoved) schedulePetMove()
}

function finishPetInteraction(event: PointerEvent, shouldTriggerClick: boolean) {
  const state = dragState
  if (!state || state.pointerId !== event.pointerId) return
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  dragState = undefined
  isDragging.value = false
  if (moveAnimationFrame !== undefined) {
    window.cancelAnimationFrame(moveAnimationFrame)
    moveAnimationFrame = undefined
  }
  queuePetMove('end')
  if (!shouldTriggerClick || state.hasMoved) return
  if (isReminderVisible.value) {
    requestOpenToday()
    return
  }
  playAction(resolveRandomAction(desktopPetInteractiveActions))
}

function handlePointerUp(event: PointerEvent) {
  finishPetInteraction(event, true)
}

function handlePointerCancel(event: PointerEvent) {
  finishPetInteraction(event, false)
}

function showReminder() {
  isReminderVisible.value = true
  if (reminderTimer !== undefined) window.clearTimeout(reminderTimer)
  reminderTimer = window.setTimeout(() => {
    isReminderVisible.value = false
    reminderTimer = undefined
  }, REMINDER_BUBBLE_DURATION)
  playAction('notify')
}

async function openToday() {
  isReminderVisible.value = false
  if (reminderTimer !== undefined) {
    window.clearTimeout(reminderTimer)
    reminderTimer = undefined
  }
  await window.desktopWorkspace.desktopPet.openToday()
}

/** 主窗口可能正处于关闭或重载阶段，导航失败时保留宠物窗口供用户重试。 */
function requestOpenToday() {
  void openToday().catch(() => undefined)
}

function handleMotionPreferenceChange(event: MediaQueryListEvent) {
  prefersReducedMotion.value = event.matches
  playAction('idle')
  scheduleAmbientAction()
}

onMounted(() => {
  removeActionListener = window.desktopWorkspace.desktopPet.onAction((action) => {
    if (action === 'notify') showReminder()
    else {
      playAction(action)
      if (action === 'idle') scheduleAmbientAction()
    }
  })
  reducedMotionQuery.addEventListener('change', handleMotionPreferenceChange)
  playAction('idle')
  scheduleAmbientAction()
})

onBeforeUnmount(() => {
  clearFrameTimer()
  clearFrameTransition()
  clearAmbientTimer()
  if (reminderTimer !== undefined) window.clearTimeout(reminderTimer)
  if (moveAnimationFrame !== undefined) window.cancelAnimationFrame(moveAnimationFrame)
  removeActionListener?.()
  reducedMotionQuery.removeEventListener('change', handleMotionPreferenceChange)
})
</script>

<style scoped lang="scss">
.desktop-pet {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: transparent;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.desktop-pet.dragging {
  cursor: grabbing;
}

.pet-sprite-stage {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.pet-sprite {
  position: absolute;
  inset: 0;
  background-repeat: no-repeat;
  image-rendering: auto;
  pointer-events: none;
}

.pet-sprite-current {
  z-index: 1;
}

.pet-sprite-previous {
  z-index: 2;
  opacity: 1;
  transition: opacity 90ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: opacity;
}

.pet-sprite-previous.is-fading {
  opacity: 0;
}

.reminder-bubble {
  position: absolute;
  z-index: 3;
  top: 6px;
  left: 50%;
  max-width: calc(100% - 12px);
  padding: 6px 10px;
  overflow: hidden;
  border: 1px solid rgb(255 255 255 / 84%);
  border-radius: 999px;
  color: #5f4f47;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 5px 16px rgb(75 58 49 / 20%);
  cursor: pointer;
  font: 650 12px/1.2 'Microsoft YaHei UI', 'PingFang SC', sans-serif;
  text-overflow: ellipsis;
  white-space: nowrap;
  transform: translateX(-50%);
}

.reminder-bubble:hover {
  background: #fff;
}

.reminder-bubble:focus-visible {
  outline: 2px solid #ff9a7a;
  outline-offset: 2px;
}
</style>
