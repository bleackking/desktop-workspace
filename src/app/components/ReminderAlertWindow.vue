<template>
  <main
    class="reminder-window"
    :class="{ 'is-ready': isReady, 'is-leaving': isLeaving }"
  >
    <article class="reminder-card" :aria-busy="isActing">
      <header class="reminder-header">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">
            <span></span>
          </span>
          <span class="brand-name">桌面工作台</span>
          <span class="brand-divider" aria-hidden="true"></span>
          <span class="arrival-label">提醒时间到了</span>
        </div>
        <Button
          class="close-button"
          type="text"
          shape="circle"
          aria-label="关闭提醒浮窗"
          :disabled="isActing || isLeaving"
          @click="handleClose"
        >
          <CloseOutlined />
        </Button>
      </header>

      <section class="reminder-content" aria-live="polite">
        <div class="time-orbit" aria-hidden="true">
          <span class="orbit-runner"></span>
          <span class="clock-face">
            <ClockCircleOutlined />
          </span>
        </div>
        <div class="reminder-copy">
          <p class="eyebrow"><span></span>现在 · 提醒事项</p>
          <h1>{{ alertPayload?.title || '提醒事项' }}</h1>
          <p class="supporting-copy" :class="{ 'is-error': errorMessage }">
            {{ errorMessage || '时间到了，可以开始处理这件事。' }}
          </p>
        </div>
      </section>

      <footer class="reminder-actions">
        <div class="primary-actions">
          <Button
            class="complete-button"
            type="primary"
            size="large"
            :loading="isActing"
            :disabled="isLeaving"
            @click="handleComplete"
          >
            <template #icon><CheckOutlined /></template>
            完成
          </Button>
          <Button
            class="snooze-button"
            size="large"
            :disabled="isActing || isLeaving"
            @click="handleSnooze"
          >
            <template #icon><ClockCircleOutlined /></template>
            10 分钟后提醒
          </Button>
        </div>
        <Button
          class="dismiss-button"
          type="text"
          size="small"
          :disabled="isActing || isLeaving"
          @click="handleDismiss"
        >
          忽略本次
        </Button>
      </footer>
    </article>
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  CheckOutlined,
  ClockCircleOutlined,
  CloseOutlined,
} from '@antdv-next/icons'
import { Button } from 'antdv-next'
import type { ReminderAlertPayload } from '@shared/reminders'
import type { ReminderSoundVoice } from '@shared/settings'

const alertPayload = ref<ReminderAlertPayload | null>(null)
const errorMessage = ref('')
const isActing = ref(false)
const isLeaving = ref(false)
const isReady = ref(false)
let removeAlertListener: (() => void) | undefined
let reminderSound: HTMLAudioElement | undefined
let playedAlertInstanceId = ''

const EXIT_ANIMATION_DURATION = 340
const REMINDER_SOUND_SOURCES: Record<ReminderSoundVoice, string> = {
  'female-1': 'audio/message/女声1.mp3',
  'female-2': 'audio/message/女声2.mp3',
  'male-1': 'audio/message/男声1.mp3',
  'male-2': 'audio/message/男声2.mp3',
}

/** 每个提醒实例只播放一次语音，避免加载数据与事件通知重复触发。 */
function playReminderSound(payload: ReminderAlertPayload) {
  if (!payload.notificationSound || playedAlertInstanceId === payload.instanceId) return
  playedAlertInstanceId = payload.instanceId
  reminderSound?.pause()
  reminderSound = new Audio(
    new URL(REMINDER_SOUND_SOURCES[payload.notificationSoundVoice], document.baseURI).href,
  )
  void reminderSound.play().catch(() => {
    // 语音属于非关键反馈，资源播放失败时仍正常展示和处理提醒。
  })
}

function applyAlert(payload: ReminderAlertPayload) {
  alertPayload.value = payload
  errorMessage.value = ''
  playReminderSound(payload)
}

async function performAction(action: (instanceId: string) => Promise<unknown>) {
  if (!alertPayload.value || isActing.value) return
  isActing.value = true
  errorMessage.value = ''
  try {
    await action(alertPayload.value.instanceId)
    await closeWithAnimation()
  } catch {
    errorMessage.value = '暂时无法处理提醒，请稍后重试。'
    isActing.value = false
  }
}

function waitForExitAnimation() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const duration = reduceMotion ? 100 : EXIT_ANIMATION_DURATION
  return new Promise<void>((resolve) => window.setTimeout(resolve, duration))
}

async function closeWithAnimation() {
  if (isLeaving.value) return
  isLeaving.value = true
  await waitForExitAnimation()
  try {
    await window.desktopWorkspace.reminders.closeAlert()
  } catch {
    isLeaving.value = false
    isActing.value = false
    errorMessage.value = '暂时无法关闭提醒，请稍后重试。'
  }
}

function handleComplete() {
  return performAction((instanceId) => window.desktopWorkspace.reminders.complete(instanceId))
}

function handleSnooze() {
  return performAction((instanceId) =>
    window.desktopWorkspace.reminders.snooze(instanceId, 10),
  )
}

function handleDismiss() {
  return performAction((instanceId) => window.desktopWorkspace.reminders.dismiss(instanceId))
}

function handleClose() {
  if (!isActing.value) void closeWithAnimation()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') void handleClose()
}

onMounted(async () => {
  removeAlertListener = window.desktopWorkspace.reminders.onAlertChanged(applyAlert)
  window.addEventListener('keydown', handleKeydown)

  try {
    const activeAlert = await window.desktopWorkspace.reminders.getAlert()
    if (activeAlert) applyAlert(activeAlert)
  } catch {
    errorMessage.value = '提醒内容加载失败，请关闭后在“今天”中处理。'
  } finally {
    requestAnimationFrame(() => {
      isReady.value = true
    })
  }
})

onBeforeUnmount(() => {
  removeAlertListener?.()
  reminderSound?.pause()
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.reminder-window {
  --alert-ink: var(--dw-color-text);
  --alert-secondary: var(--dw-color-text-secondary);
  --alert-blue: var(--dw-color-primary);
  --alert-blue-strong: var(--dw-color-primary-strong);
  --alert-blue-soft: var(--dw-color-primary-soft);
  --alert-border: var(--dw-color-border);
  --alert-surface: var(--dw-color-surface-elevated);
  --alert-subtle: var(--dw-color-surface-muted);
  width: 100%;
  height: 100%;
  padding: 10px;
  transform: translate3d(calc(100% + 24px), 0, 0);
  transition: transform var(--dw-motion-slow) cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.reminder-window.is-ready {
  transform: translate3d(0, 0, 0);
}

.reminder-window.is-ready.is-leaving {
  transform: translate3d(calc(100% + 24px), 0, 0);
  transition-duration: var(--dw-motion-slow);
  transition-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
}

.reminder-card {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--alert-border);
  border-radius: 24px;
  color: var(--alert-ink);
  background: var(--alert-surface);
  box-shadow: var(--dw-shadow-soft);
}

.reminder-card::before {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 4px;
  background: var(--alert-blue);
  content: '';
}

.reminder-header {
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px 4px 20px;
  -webkit-app-region: drag;
}

.brand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.brand-mark {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--alert-blue) 32%, transparent);
  border-radius: 50%;
  background: var(--alert-blue-soft);
}

.brand-mark span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--alert-blue);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--alert-blue) 12%, transparent);
}

.brand-name,
.arrival-label {
  overflow: hidden;
  font-size: 14px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.brand-name {
  font-weight: 700;
  color: var(--alert-ink);
}

.arrival-label {
  color: var(--alert-secondary);
}

.brand-divider {
  width: 1px;
  height: 12px;
  background: var(--alert-border);
}

.close-button {
  width: 30px;
  min-width: 30px;
  height: 30px;
  color: var(--alert-secondary);
  -webkit-app-region: no-drag;
}

.close-button:hover {
  color: var(--alert-ink) !important;
  background: var(--alert-subtle) !important;
}

.reminder-content {
  display: grid;
  min-height: 116px;
  flex: 1;
  grid-template-columns: 74px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  padding: 4px 24px 8px;
}

.time-orbit {
  position: relative;
  display: grid;
  width: 70px;
  height: 70px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--alert-blue) 20%, transparent);
  border-radius: 50%;
  background: var(--alert-blue-soft);
  box-shadow: inset 0 0 0 8px color-mix(in srgb, var(--alert-surface) 42%, transparent);
}

.clock-face {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 50%;
  color: var(--alert-blue);
  background: var(--alert-surface);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--alert-blue) 16%, transparent);
  font-size: 20px;
}

.orbit-runner {
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  animation: orbit 4.8s linear infinite;
}

.orbit-runner::after {
  position: absolute;
  top: 2px;
  left: 50%;
  width: 8px;
  height: 8px;
  border: 2px solid var(--alert-surface);
  border-radius: 50%;
  background: var(--alert-blue);
  box-shadow: 0 2px 6px color-mix(in srgb, var(--alert-blue) 30%, transparent);
  content: '';
  transform: translate(-50%, -50%);
}

.reminder-copy {
  min-width: 0;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 5px;
  color: var(--alert-blue-strong);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.eyebrow span {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--alert-blue);
}

h1 {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  font-size: 23px;
  font-weight: 750;
  letter-spacing: -0.02em;
  line-height: 1.38;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.supporting-copy {
  overflow: hidden;
  margin: 5px 0 0;
  color: var(--alert-secondary);
  font-size: 14px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.supporting-copy.is-error {
  color: var(--dw-color-error);
}

.reminder-actions {
  padding: 8px 20px 12px;
  border-top: 1px solid var(--alert-border);
  background: color-mix(in srgb, var(--alert-subtle) 62%, transparent);
  -webkit-app-region: no-drag;
}

.primary-actions {
  display: grid;
  grid-template-columns: 0.86fr 1.14fr;
  gap: 10px;
}

.primary-actions :deep(.ant-btn) {
  height: 40px;
  border-radius: 11px;
  box-shadow: none;
  font-size: 14px;
  font-weight: 650;
}

.complete-button {
  border-color: var(--alert-blue) !important;
  background: var(--alert-blue) !important;
}

.complete-button:hover {
  border-color: var(--alert-blue-strong) !important;
  background: var(--alert-blue-strong) !important;
}

.snooze-button {
  border-color: color-mix(in srgb, var(--alert-blue) 18%, transparent);
  color: var(--alert-blue-strong);
  background: var(--alert-surface);
}

.snooze-button:hover {
  border-color: color-mix(in srgb, var(--alert-blue) 38%, transparent) !important;
  color: var(--alert-blue-strong) !important;
  background: var(--alert-blue-soft) !important;
}

.dismiss-button {
  display: block;
  height: 24px;
  margin: 3px auto -5px;
  padding: 0 10px;
  color: var(--alert-secondary);
  font-size: 12px;
}

.dismiss-button:hover {
  color: var(--alert-ink) !important;
  background: transparent !important;
}

@keyframes orbit {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .reminder-window {
    opacity: 0;
    transition: opacity var(--dw-motion-fast) ease;
    transform: none;
  }

  .reminder-window.is-ready {
    opacity: 1;
  }

  .reminder-window.is-ready.is-leaving {
    opacity: 0;
    transform: none;
    transition-duration: 90ms;
  }

  .orbit-runner {
    animation: none;
  }
}
</style>
