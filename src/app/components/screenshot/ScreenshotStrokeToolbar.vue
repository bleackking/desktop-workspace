<template>
  <div class="screenshot-format-toolbar" role="toolbar" :aria-label="`${label}格式工具栏`">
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
