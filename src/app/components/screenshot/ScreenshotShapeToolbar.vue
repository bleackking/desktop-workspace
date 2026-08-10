<template>
  <div class="shape-toolbar" role="toolbar" aria-label="形状格式工具栏">
    <button
      v-for="item in shapeOptions"
      :key="item.id"
      type="button"
      class="format-button"
      :class="{ active: format.tool === item.id }"
      :title="item.label"
      :aria-label="item.label"
      @click="update({ tool: item.id })"
    >
      <span class="shape-preview" :class="`shape-preview-${item.id}`" aria-hidden="true" />
    </button>

    <span class="toolbar-divider" />
    <button
      type="button"
      class="format-button"
      :class="{ active: !format.filled }"
      title="仅描边"
      aria-label="仅描边"
      @click="update({ filled: false })"
    >
      <span class="fill-preview outline-preview" aria-hidden="true" />
    </button>
    <button
      type="button"
      class="format-button"
      :class="{ active: format.filled }"
      title="填充"
      aria-label="填充"
      @click="update({ filled: true })"
    >
      <span class="fill-preview" :style="{ background: format.color }" aria-hidden="true" />
    </button>

    <span class="toolbar-divider" />
    <button
      v-for="width in SCREENSHOT_STROKE_WIDTHS"
      :key="width"
      type="button"
      class="stroke-button"
      :class="{ active: format.strokeWidth === width }"
      :title="`${width}px`"
      :aria-label="`线宽 ${width}px`"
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
      :aria-label="`形状颜色 ${color}`"
      @click="update({ color })"
    />
    <label class="custom-color" title="自定义形状颜色">
      <span aria-hidden="true">+</span>
      <input type="color" :value="format.color" @input="updateCustomColor" />
    </label>
  </div>
</template>

<script setup lang="ts">
/** 形状标注专用配置栏，独立维护形状类型、填充、线宽和颜色。 */
import type { ScreenshotShapeFormatting, ScreenshotShapeTool } from './types'
import { SCREENSHOT_COLOR_PRESETS, SCREENSHOT_STROKE_WIDTHS } from './options'

defineProps<{
  format: ScreenshotShapeFormatting
}>()

const emit = defineEmits<{
  update: [patch: Partial<ScreenshotShapeFormatting>]
}>()

const shapeOptions: { id: ScreenshotShapeTool; label: string }[] = [
  { id: 'rectangle', label: '矩形' },
  { id: 'circle', label: '圆形' },
]

function update(patch: Partial<ScreenshotShapeFormatting>) {
  emit('update', patch)
}

function updateCustomColor(event: Event) {
  update({ color: (event.target as HTMLInputElement).value })
}
</script>

<style scoped lang="scss">
.shape-toolbar {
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

.format-button,
.stroke-button {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  color: #1e293b;
  background: transparent;
  cursor: pointer;
}

.format-button:hover,
.format-button.active,
.stroke-button:hover,
.stroke-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.shape-preview,
.fill-preview {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 1.6px solid currentcolor;
}

.shape-preview-circle {
  border-radius: 50%;
}

.outline-preview {
  background: #fff;
}

.stroke-preview {
  display: block;
  width: 18px;
  min-height: 1px;
  border-radius: 999px;
  background: currentcolor;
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
