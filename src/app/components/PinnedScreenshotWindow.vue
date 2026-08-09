<template>
  <main
    class="pinned-screenshot"
    :class="{ 'toolbar-hidden': pin?.hideToolbar }"
  >
    <img
      v-if="pin"
      :src="pin.imageDataUrl"
      alt="固定在桌面上的截图"
      draggable="false"
    />
    <div v-else class="loading-state">正在载入截图…</div>

    <div v-if="pin" class="pin-toolbar" aria-label="贴图工具栏">
      <span class="drag-handle" title="拖动贴图">⋮⋮</span>
      <button type="button" title="降低透明度" @click="changeOpacity(-0.1)">−</button>
      <span class="opacity-label">{{ Math.round(pin.opacity * 100) }}%</span>
      <button type="button" title="提高透明度" @click="changeOpacity(0.1)">＋</button>
      <button type="button" class="close-button" title="关闭贴图" @click="closePin">×</button>
    </div>
  </main>
</template>

<script setup lang="ts">
/** 始终置顶的截图参考窗口，仅展示当前贴图并提供透明度与关闭操作。 */
import { onMounted, ref } from 'vue'
import type { PinnedScreenshotView } from '@shared/screenshot'

const pinId = new URLSearchParams(window.location.search).get('pinId') ?? ''
const pin = ref<PinnedScreenshotView>()

function clampOpacity(value: number) {
  return Math.min(1, Math.max(0.4, Math.round(value * 10) / 10))
}

async function changeOpacity(delta: number) {
  if (!pin.value) return
  const opacity = clampOpacity(pin.value.opacity + delta)
  try {
    await window.desktopWorkspace.screenshot.setPinOpacity(pin.value.pinId, opacity)
    pin.value = { ...pin.value, opacity }
  } catch {
    // 窗口可能已由主进程关闭，无需在短生命周期贴图中追加错误弹窗。
  }
}

function closePin() {
  if (!pin.value) return
  void window.desktopWorkspace.screenshot.closePin(pin.value.pinId).catch(() => undefined)
}

onMounted(async () => {
  if (!pinId) return
  try {
    pin.value = await window.desktopWorkspace.screenshot.getPin(pinId)
  } catch {
    window.close()
  }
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
  -webkit-app-region: drag;
}

.pinned-screenshot img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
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
  height: 34px;
  align-items: center;
  gap: 3px;
  padding: 3px 5px;
  border: 1px solid rgb(255 255 255 / 42%);
  border-radius: 9px;
  color: #f8fafc;
  background: rgb(15 23 42 / 76%);
  box-shadow: 0 8px 24px rgb(15 23 42 / 28%);
  backdrop-filter: blur(12px);
  opacity: 1;
  transition: opacity 160ms ease;
  -webkit-app-region: no-drag;
}

.toolbar-hidden .pin-toolbar {
  opacity: 0;
}

.toolbar-hidden:hover .pin-toolbar,
.toolbar-hidden:focus-within .pin-toolbar {
  opacity: 1;
}

.drag-handle {
  padding: 0 4px;
  color: #cbd5e1;
  cursor: move;
  letter-spacing: -2px;
}

.pin-toolbar button {
  display: grid;
  width: 27px;
  height: 27px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: 500 17px/1 sans-serif;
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
</style>
