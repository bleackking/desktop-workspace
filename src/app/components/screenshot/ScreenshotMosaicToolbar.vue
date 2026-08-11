<template>
  <div class="mosaic-toolbar" role="toolbar" aria-label="马赛克格式工具栏">
    <button
      type="button"
      class="mode-button"
      :class="{ active: format.mode === 'area' }"
      title="区域填充马赛克"
      aria-label="区域填充马赛克"
      @click="update({ mode: 'area' })"
    >
      <i class="mosaic-preview area-preview" aria-hidden="true" />
    </button>
    <button
      type="button"
      class="mode-button"
      :class="{ active: format.mode === 'brush' }"
      title="自由涂抹马赛克"
      aria-label="自由涂抹马赛克"
      @click="update({ mode: 'brush' })"
    >
      <i class="mosaic-preview brush-preview" aria-hidden="true" />
    </button>

    <span class="toolbar-divider" />

    <label
      v-if="format.mode === 'brush'"
      class="range-control"
      title="马赛克笔刷宽度"
    >
      <output class="range-value brush-value">{{ format.brushSize }}</output>
      <input
        type="range"
        min="8"
        max="64"
        step="1"
        :value="format.brushSize"
        aria-label="马赛克笔刷宽度"
        @input="updateBrushSize"
      />
      <span class="toolbar-divider" />
    </label>

    <label class="range-control" title="马赛克颗粒强度">
      <input
        type="range"
        min="1"
        max="8"
        step="1"
        :value="format.strength"
        aria-label="马赛克颗粒强度"
        @input="updateStrength"
      />
      <output class="range-value strength-value">{{ format.strength }}</output>
    </label>
  </div>
</template>

<script setup lang="ts">
/** 马赛克配置栏，用于切换区域/涂抹模式并调整像素化参数。 */
import type { ScreenshotMosaicFormatting } from './types'

defineProps<{
  format: ScreenshotMosaicFormatting
}>()

const emit = defineEmits<{
  update: [patch: Partial<ScreenshotMosaicFormatting>]
}>()

function update(patch: Partial<ScreenshotMosaicFormatting>) {
  emit('update', patch)
}

function updateBrushSize(event: Event) {
  emit('update', {
    brushSize: Number((event.target as HTMLInputElement).value),
  })
}

function updateStrength(event: Event) {
  emit('update', {
    strength: Number((event.target as HTMLInputElement).value),
  })
}
</script>

<style scoped lang="scss">
.mosaic-toolbar {
  display: flex;
  width: max-content;
  min-width: max-content;
  align-items: center;
  gap: 3px;
  margin-top: 2px;
  padding: 3px 5px;
  border: 1px solid rgb(203 213 225 / 95%);
  background: rgb(255 255 255 / 98%);
  box-shadow: 0 8px 22px rgb(15 23 42 / 22%);
}

.range-control {
  display: flex;
  height: 24px;
  align-items: center;
  gap: 5px;
}

.range-value,
.mode-button {
  display: grid;
  height: 24px;
  box-sizing: border-box;
  place-items: center;
}

.range-value {
  min-width: 24px;
  padding: 0 4px;
  color: #334155;
  font: 500 12px/1 Consolas, monospace;
}

.brush-value {
  color: #fff;
  background: #2563eb;
}

.strength-value {
  min-width: 18px;
  padding: 0 2px;
}

.mode-button {
  width: 24px;
  padding: 0;
  border: 0;
  color: #334155;
  background: transparent;
  cursor: pointer;
}

.mode-button:hover,
.mode-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.mosaic-preview {
  display: block;
  box-sizing: border-box;
}

.area-preview {
  width: 14px;
  height: 14px;
  border: 1px solid #64748b;
  background:
    conic-gradient(
      #334155 25%,
      #cbd5e1 0 50%,
      #334155 0 75%,
      #cbd5e1 0
    ) 0 0 / 6px 6px;
}

.brush-preview {
  width: 16px;
  height: 8px;
  border: 1px solid #64748b;
  border-radius: 999px;
  background: repeating-linear-gradient(
    90deg,
    #334155 0 3px,
    #cbd5e1 3px 6px
  );
  transform: rotate(-35deg);
}

.toolbar-divider {
  width: 1px;
  height: 16px;
  margin: 0 1px;
  background: #cbd5e1;
}

input[type='range'] {
  width: 72px;
  height: 16px;
  margin: 0;
  accent-color: #2563eb;
  cursor: pointer;
}
</style>
