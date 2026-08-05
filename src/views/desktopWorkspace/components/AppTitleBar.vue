<template>
  <header :class="['title-bar', { macos: isMacOS }]">
    <div v-if="!props.hideBrand" class="brand">
      <span v-if="!props.title" class="brand-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="4" y="6" width="16" height="13" rx="3" />
          <path d="M8 6V4.5M16 6V4.5M8 12h8M8 15h5" />
        </svg>
      </span>
      <span v-if="props.title" class="window-title">{{ props.title }}</span>
      <span v-else class="brand-title" aria-label="桌面工作台，你的专属桌面助手">
        <span class="brand-title-track" aria-hidden="true">
          <span>桌面工作台</span>
          <span>你的专属桌面助手</span>
          <span>桌面工作台</span>
        </span>
      </span>
    </div>
    <div v-else class="title-bar-spacer" aria-hidden="true" />
    <div v-if="!isMacOS" class="window-controls" aria-label="窗口控制">
      <button type="button" aria-label="最小化" @click="handleWindowControl('minimize')">
        <MinusOutlined class="window-icon" />
      </button>
      <button
        type="button"
        :aria-label="isMaximized ? '还原窗口' : '最大化'"
        @click="handleWindowControl('toggle-maximize')"
      >
        <svg
          v-if="isMaximized"
          class="window-icon restore-window-icon"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path d="M5.5 5V2.5h8v8H11" />
          <rect x="2.5" y="5.5" width="8" height="8" rx="0.5" />
        </svg>
        <BorderOutlined v-else class="window-icon" />
      </button>
      <button
        type="button"
        class="close-button"
        aria-label="关闭"
        @click="handleWindowControl('close')"
      >
        <CloseOutlined class="window-icon" />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
/** 跨平台标题栏：macOS 使用原生交通灯，其他平台保留自定义窗口控制。 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { BorderOutlined, CloseOutlined, MinusOutlined } from '@antdv-next/icons'
import type { WindowControlAction } from '@shared/ipc'

const props = defineProps<{
  title?: string
  hideBrand?: boolean
}>()
const isMacOS = window.desktopWorkspace.app.platform === 'macos'
const isMaximized = ref(false)
let stopMaximizedStateListener: (() => void) | undefined

onMounted(async () => {
  if (isMacOS) return
  stopMaximizedStateListener = window.desktopWorkspace.windows.onMaximizedChanged((value) => {
    isMaximized.value = value
  })
  isMaximized.value = await window.desktopWorkspace.windows.getIsMaximized()
})

onBeforeUnmount(() => stopMaximizedStateListener?.())

async function handleWindowControl(action: WindowControlAction) {
  const windowState = await window.desktopWorkspace.windows.control(action)
  if (typeof windowState === 'boolean') isMaximized.value = windowState
}
</script>

<style scoped lang="scss">
.title-bar {
  display: flex;
  box-sizing: border-box;
  height: 56px;
  flex: 0 0 56px;
  align-items: center;
  justify-content: space-between;
  padding-left: 24px;
  border-bottom: 1px solid var(--dw-color-border);
  background: linear-gradient(110deg, var(--dw-color-surface-muted), var(--dw-color-surface));
  user-select: none;
  -webkit-app-region: drag;
}
.title-bar-spacer {
  align-self: stretch;
  flex: 1 1 auto;
}

.title-bar.macos {
  justify-content: center;
  padding: 0 88px;
}

.title-bar.macos .brand {
  gap: 0;
  font-size: 14px;
  font-weight: 600;
}

.title-bar.macos .brand-icon {
  display: none;
}

.title-bar.macos .brand-title {
  width: 190px;
}

.title-bar.macos .brand-title-track {
  font-size: 14px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  color: var(--dw-color-text);
  font-size: 18px;
  font-weight: 650;
  letter-spacing: 0.2px;
}
.brand-icon {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border-radius: 7px;
  color: var(--dw-color-on-accent);
  background: linear-gradient(135deg, var(--dw-color-primary), var(--dw-color-primary-strong));
  box-shadow: 0 5px 12px color-mix(in srgb, var(--dw-color-primary) 22%, transparent);
}
.brand-icon svg {
  width: 17px;
  height: 17px;
}

.brand-title {
  display: block;
  width: 210px;
  height: 26px;
  overflow: hidden;
  line-height: 26px;
}

.window-title {
  font-size: 16px;
  font-weight: 650;
}

.brand-title-track {
  display: flex;
  flex-direction: column;
  animation: brand-title-roll 7s cubic-bezier(0.65, 0, 0.35, 1) infinite;
  will-change: transform;
}

.brand-title-track > span {
  height: 26px;
  flex: 0 0 26px;
  white-space: nowrap;
}

/* 品牌副标题使用独立展示字体，正文与操作区域继续保持系统字体的可读性。 */
.brand-title-track > span:nth-child(2) {
  color: var(--dw-color-text);
  font-family: 'DW XiMai Xihuan', 'Kaiti SC', 'STKaiti', 'KaiTi', serif;
  font-size: 22px;
  font-style: normal;
  font-weight: 700;
  letter-spacing: 0.2px;
  -webkit-text-stroke: 0.35px currentColor;
}

.window-controls {
  display: flex;
  align-self: stretch;
  -webkit-app-region: no-drag;
}
.window-controls button {
  display: grid;
  width: 52px;
  padding: 0;
  place-items: center;
  border: 0;
  color: var(--dw-color-text);
  background: transparent;
  transition:
    color var(--dw-motion-fast) ease,
    background-color var(--dw-motion-fast) ease;
}
.window-controls button:hover {
  background: var(--dw-color-hover);
}
.window-controls button:active {
  background: var(--dw-color-selected);
}

.window-controls .close-button:hover {
  color: var(--dw-color-on-accent);
  background: var(--dw-color-error);
}

.window-controls .close-button:active {
  background: color-mix(in srgb, var(--dw-color-error) 78%, black);
}

.window-icon {
  display: block;
  color: currentColor;
  font-size: 16px;
  line-height: 1;
}

.restore-window-icon {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  stroke-linecap: square;
  stroke-linejoin: round;
  stroke-width: 1.5;
}

@keyframes brand-title-roll {
  0%,
  38% {
    transform: translateY(0);
  }

  50%,
  88% {
    transform: translateY(-26px);
  }

  100% {
    transform: translateY(-52px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .brand-title-track {
    animation: none;
  }
}
</style>
