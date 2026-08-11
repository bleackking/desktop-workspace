<template>
  <div class="screenshot-toolbar" role="toolbar" aria-label="截图标注工具栏">
    <button
      type="button"
      class="tool-button shape-tool-button"
      :class="{ active: isShapeActive }"
      title="形状"
      aria-label="形状"
      @click="selectShape(props.shapeTool)"
    >
      <span class="shape-tool-glyph" aria-hidden="true">
        <i class="shape-tool-rectangle" />
        <i class="shape-tool-circle" />
      </span>
    </button>

    <button
      v-for="item in tools"
      :key="item.id"
      type="button"
      class="tool-button"
      :class="{ active: props.tool === item.id }"
      :title="item.label"
      :aria-label="item.label"
      @click="selectToolbarTool(item.id)"
    >
      <span aria-hidden="true">{{ item.icon }}</span>
    </button>

    <span class="toolbar-divider" />
    <div v-if="props.tool !== 'mosaic'" class="color-control">
      <button
        type="button"
        class="tool-button color-button"
        title="标注颜色"
        aria-label="标注颜色"
        @click="isColorPanelOpen = !isColorPanelOpen"
      >
        <span class="color-swatch" :style="{ background: props.color }" />
      </button>
      <div v-if="isColorPanelOpen" class="color-panel" @pointerdown.stop>
        <button
          v-for="preset in colorPresets"
          :key="preset"
          type="button"
          class="preset-color"
          :class="{ active: preset.toLowerCase() === props.color.toLowerCase() }"
          :style="{ background: preset }"
          :aria-label="`选择颜色 ${preset}`"
          @click="selectColor(preset)"
        />
        <label class="custom-color">
          自定义
          <input type="color" :value="props.color" @input="handleCustomColor" />
        </label>
      </div>
    </div>

    <button type="button" class="tool-button" title="撤销" aria-label="撤销" @click="emit('undo')">
      ↶
    </button>
    <button type="button" class="tool-button" title="重做" aria-label="重做" @click="emit('redo')">
      ↷
    </button>
    <button
      type="button"
      class="tool-button"
      title="长截图"
      aria-label="长截图"
      :disabled="props.busy"
      @click="emit('longCapture')"
    >
      ⇣
    </button>
    <button
      type="button"
      class="tool-button"
      title="固定在屏幕"
      aria-label="固定在屏幕"
      :disabled="props.busy"
      @click="emit('output', 'pin')"
    >
      <PushpinOutlined class="toolbar-action-icon" />
    </button>
    <button
      type="button"
      class="tool-button"
      title="保存"
      aria-label="保存"
      :disabled="props.busy"
      @click="emit('output', 'save')"
    >
      <DownloadOutlined class="toolbar-action-icon" />
    </button>
    <button
      type="button"
      class="tool-button confirm-button"
      title="确认截图（Enter）"
      aria-label="确认截图"
      :disabled="props.busy"
      @click="emit('output', 'copy')"
    >
      ✓
    </button>
    <button
      type="button"
      class="tool-button"
      title="取消（Esc）"
      aria-label="取消截图"
      @click="emit('cancel')"
    >
      ×
    </button>
  </div>
</template>

<script setup lang="ts">
/** 截图悬浮工具栏，只负责工具选择和动作分发。 */
import { computed, ref } from 'vue'
import { DownloadOutlined, PushpinOutlined } from '@antdv-next/icons'
import type { ScreenshotOutputAction } from '@shared/screenshot'
import { SCREENSHOT_COLOR_PRESETS } from './options'
import type { ScreenshotAnnotationTool, ScreenshotShapeTool } from './types'

const props = defineProps<{
  tool: ScreenshotAnnotationTool
  color: string
  busy: boolean
  shapeTool: ScreenshotShapeTool
}>()

const emit = defineEmits<{
  selectTool: [tool: ScreenshotAnnotationTool]
  selectShape: [tool: ScreenshotShapeTool]
  updateColor: [color: string]
  undo: []
  redo: []
  longCapture: []
  output: [action: ScreenshotOutputAction]
  cancel: []
}>()

const isColorPanelOpen = ref(false)
const colorPresets = SCREENSHOT_COLOR_PRESETS
const tools: { id: ScreenshotAnnotationTool; label: string; icon: string }[] = [
  { id: 'arrow', label: '箭头', icon: '↗' },
  { id: 'line', label: '直线', icon: '╱' },
  { id: 'pen', label: '画笔', icon: '✎' },
  { id: 'text', label: '文字', icon: 'T' },
  { id: 'mosaic', label: '马赛克', icon: '▦' },
  { id: 'serial', label: '序号标记', icon: '①' },
]

const isShapeActive = computed(
  () => props.tool === 'rectangle' || props.tool === 'circle',
)

function selectColor(color: string) {
  emit('updateColor', color)
  isColorPanelOpen.value = false
}

function selectToolbarTool(tool: ScreenshotAnnotationTool) {
  isColorPanelOpen.value = false
  emit('selectTool', tool)
}

function selectShape(tool: ScreenshotShapeTool) {
  isColorPanelOpen.value = false
  emit('selectShape', tool)
}

function handleCustomColor(event: Event) {
  emit('updateColor', (event.target as HTMLInputElement).value)
}
</script>

<style scoped lang="scss">
.screenshot-toolbar {
  display: flex;
  width: max-content;
  min-width: max-content;
  align-items: center;
  gap: 2px;
  padding: 3px 7px;
  border: 1px solid rgb(255 255 255 / 68%);
  border-radius: 11px;
  background: rgb(255 255 255 / 94%);
  box-shadow: 0 10px 28px rgb(15 23 42 / 26%);
  backdrop-filter: blur(14px);
  user-select: none;
}

.shape-tool-glyph {
  position: relative;
  display: block;
  width: 22px;
  height: 22px;
}

.shape-tool-glyph i {
  position: absolute;
  display: block;
  box-sizing: border-box;
  border: 1.7px solid currentcolor;
}

.shape-tool-rectangle {
  top: 1px;
  left: 1px;
  width: 14px;
  height: 14px;
}

.shape-tool-circle {
  right: 0;
  bottom: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
}

.tool-button {
  display: grid;
  flex: 0 0 29px;
  width: 29px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  color: #111827;
  background: transparent;
  cursor: pointer;
  font: 600 19px/1 system-ui, sans-serif;
}

.toolbar-action-icon {
  font-size: 20px;
}

.tool-button:hover,
.tool-button.active {
  color: #2563eb;
  background: #e8f1ff;
}

.tool-button:disabled {
  cursor: wait;
  opacity: 0.45;
}

.confirm-button {
  color: #fff;
  background: #2563eb;
}

.confirm-button:hover {
  color: #fff;
  background: #1d4ed8;
}

.toolbar-divider {
  flex: 0 0 1px;
  width: 1px;
  height: 20px;
  margin: 0 3px;
  background: #dbe2ec;
}

.color-control {
  position: relative;
  flex: 0 0 auto;
}

.color-swatch {
  width: 17px;
  height: 17px;
  border: 2px solid #fff;
  border-radius: 1px;
  box-shadow: 0 0 0 1px rgb(15 23 42 / 25%);
}

.color-panel {
  position: absolute;
  bottom: calc(100% + 14px);
  left: 50%;
  display: grid;
  width: 196px;
  grid-template-columns: repeat(4, 30px);
  justify-content: center;
  gap: 10px;
  padding: 14px;
  border: 1px solid rgb(255 255 255 / 70%);
  border-radius: 13px;
  background: rgb(255 255 255 / 96%);
  box-shadow: 0 12px 32px rgb(15 23 42 / 24%);
  transform: translateX(-50%);
}

.preset-color {
  width: 28px;
  height: 28px;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgb(15 23 42 / 20%);
  cursor: pointer;
}

.preset-color.active {
  box-shadow: 0 0 0 3px #93c5fd;
}

.custom-color {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  justify-content: space-between;
  color: #475569;
  font-size: 13px;
}

.custom-color input {
  width: 52px;
  height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
}
</style>
