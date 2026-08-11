<template>
  <div class="stroke-toolbar" role="toolbar" :aria-label="`${label}格式工具栏`">
    <button
      v-for="width in SCREENSHOT_STROKE_WIDTHS"
      :key="width"
      type="button"
      class="stroke-button"
      :class="{ active: format.strokeWidth === width }"
      :title="`${width}px`"
      :aria-label="`${label}粗细 ${width}px`"
      @click="update({ strokeWidth: width })"
    >
      <span class="stroke-preview" :style="{ height: `${Math.min(width, 8)}px` }" />
    </button>

    <span class="toolbar-divider" />
    <button
      v-for="color in SCREENSHOT_COLOR_PRESETS"
      :key="color"
      type="button"
      class="color-button"
      :class="{ active: color.toLowerCase() === format.color.toLowerCase() }"
      :style="{ background: color }"
      :aria-label="`${label}颜色 ${color}`"
      @click="update({ color })"
    />
    <label class="custom-color" :title="`自定义${label}颜色`">
      <span aria-hidden="true">+</span>
      <input type="color" :value="format.color" @input="updateCustomColor" />
    </label>
  </div>
</template>

<script setup lang="ts">
/** 直线与画笔共用配置栏结构，但由截图编辑器分别传入并保存即时样式。 */
import { computed } from 'vue'
import type { ScreenshotStrokeFormatting } from './types'
import { SCREENSHOT_COLOR_PRESETS, SCREENSHOT_STROKE_WIDTHS } from './options'

const props = defineProps<{
  tool: 'line' | 'pen'
  format: ScreenshotStrokeFormatting
}>()

const emit = defineEmits<{
  update: [patch: Partial<ScreenshotStrokeFormatting>]
}>()

const label = computed(() => (props.tool === 'line' ? '直线' : '画笔'))

function update(patch: Partial<ScreenshotStrokeFormatting>) {
  emit('update', patch)
}

function updateCustomColor(event: Event) {
  update({ color: (event.target as HTMLInputElement).value })
}
</script>

<style scoped lang="scss">
.stroke-toolbar {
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

.stroke-button {
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  padding: 0;
  border: 0;
  color: #1e293b;
  background: transparent;
  cursor: pointer;
}

.stroke-button:hover,
.stroke-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.stroke-preview {
  display: block;
  width: 16px;
  min-height: 1px;
  border-radius: 999px;
  background: currentcolor;
}

.toolbar-divider {
  width: 1px;
  height: 16px;
  margin: 0 1px;
  background: #cbd5e1;
}

.color-button,
.custom-color {
  position: relative;
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  flex: 0 0 18px;
  border: 1px solid rgb(15 23 42 / 28%);
  cursor: pointer;
}

.color-button.active {
  outline: 2px solid #60a5fa;
  outline-offset: 1px;
}

.custom-color {
  display: grid;
  place-items: center;
  color: #334155;
  background: #fff;
  font: 700 14px/1 sans-serif;
}

.custom-color input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
