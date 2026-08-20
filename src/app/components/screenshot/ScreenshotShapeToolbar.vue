<template>
  <div class="screenshot-format-toolbar" role="toolbar" aria-label="形状格式工具栏">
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
.format-button {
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

.format-button:hover,
.format-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.shape-preview,
.fill-preview {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 1.5px solid currentcolor;
}

.shape-preview-circle {
  border-radius: 50%;
}

.outline-preview {
  background: #fff;
}
</style>
