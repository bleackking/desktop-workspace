<template>
  <div class="text-toolbar" role="toolbar" aria-label="文字格式工具栏">
    <button
      type="button"
      class="format-button strong-button"
      :class="{ active: format.bold }"
      title="粗体"
      aria-label="粗体"
      @click="update({ bold: !format.bold })"
    >
      B
    </button>
    <button
      type="button"
      class="format-button italic-button"
      :class="{ active: format.italic }"
      title="斜体"
      aria-label="斜体"
      @click="update({ italic: !format.italic })"
    >
      I
    </button>
    <button
      type="button"
      class="format-button outline-button"
      :class="{ active: format.outline }"
      title="文字描边"
      aria-label="文字描边"
      @click="update({ outline: !format.outline })"
    >
      A
    </button>

    <select
      class="format-select font-select"
      :value="format.fontFamily"
      aria-label="字体"
      @change="updateFontFamily"
    >
      <option v-for="font in fontFamilies" :key="font.value" :value="font.value">
        {{ font.label }}
      </option>
    </select>

    <select
      class="format-select size-select"
      :value="format.fontSize"
      aria-label="字号"
      @change="updateFontSize"
    >
      <option v-for="size in fontSizes" :key="size" :value="size">
        {{ size }}
      </option>
    </select>

    <span class="toolbar-divider" />
    <button
      v-for="color in colorPresets"
      :key="color"
      type="button"
      class="color-button"
      :class="{ active: color.toLowerCase() === format.color.toLowerCase() }"
      :style="{ background: color }"
      :aria-label="`文字颜色 ${color}`"
      @click="update({ color })"
    />
    <label class="custom-color" title="自定义文字颜色">
      <span aria-hidden="true">+</span>
      <input type="color" :value="format.color" @input="updateCustomColor" />
    </label>
  </div>
</template>

<script setup lang="ts">
/** 文字标注专用格式栏，只负责收集格式并向截图编辑器分发。 */
import type { ScreenshotTextFormatting } from './types'

defineProps<{
  format: ScreenshotTextFormatting
}>()

const emit = defineEmits<{
  update: [patch: Partial<ScreenshotTextFormatting>]
}>()

const fontFamilies = [
  { label: '微软雅黑', value: 'Microsoft YaHei UI, PingFang SC, sans-serif' },
  { label: '宋体', value: 'SimSun, Songti SC, serif' },
  { label: '黑体', value: 'SimHei, Heiti SC, sans-serif' },
  { label: '楷体', value: 'KaiTi, Kaiti SC, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Consolas', value: 'Consolas, monospace' },
]
const fontSizes = [14, 16, 18, 20, 24, 28, 32, 40, 48, 56, 64]
const colorPresets = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#2563eb',
  '#9333ea',
  '#111827',
  '#ffffff',
]

function update(patch: Partial<ScreenshotTextFormatting>) {
  emit('update', patch)
}

function updateFontFamily(event: Event) {
  update({ fontFamily: (event.target as HTMLSelectElement).value })
}

function updateFontSize(event: Event) {
  update({ fontSize: Number((event.target as HTMLSelectElement).value) })
}

function updateCustomColor(event: Event) {
  update({ color: (event.target as HTMLInputElement).value })
}
</script>

<style scoped lang="scss">
.text-toolbar {
  display: flex;
  width: max-content;
  min-width: max-content;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
  padding: 5px 7px;
  border: 1px solid rgb(203 213 225 / 95%);
  background: rgb(255 255 255 / 98%);
  box-shadow: 0 8px 22px rgb(15 23 42 / 22%);
}

.format-button {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  color: #1e293b;
  background: transparent;
  cursor: pointer;
  font: 600 17px/1 Georgia, serif;
}

.format-button:hover,
.format-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.italic-button {
  font-style: italic;
}

.outline-button {
  color: #fff;
  text-shadow:
    -1px -1px 0 #334155,
    1px -1px 0 #334155,
    -1px 1px 0 #334155,
    1px 1px 0 #334155;
}

.format-select {
  height: 28px;
  border: 1px solid #cbd5e1;
  color: #1e293b;
  background: #fff;
  font-size: 13px;
}

.font-select {
  width: 132px;
}

.size-select {
  width: 62px;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  margin: 0 2px;
  background: #cbd5e1;
}

.color-button,
.custom-color {
  position: relative;
  width: 21px;
  height: 21px;
  box-sizing: border-box;
  flex: 0 0 21px;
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
  font: 700 16px/1 sans-serif;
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
