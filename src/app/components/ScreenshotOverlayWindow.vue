<template>
  <main
    ref="rootElement"
    class="screenshot-overlay"
    :class="{
      busy: isBusy,
      moving: interaction?.type === 'move',
    }"
    @pointerdown="handleSelectionPointerDown"
    @pointermove="handleRootPointerMove"
    @pointerup="handleSelectionPointerUp"
    @pointercancel="handleSelectionPointerUp"
    @contextmenu.capture.prevent.stop="handleContextMenu"
  >
    <canvas ref="backgroundCanvas" class="background-canvas" />

    <div
      v-if="hoveredRecognitionTarget && !selection"
      class="recognition-frame"
      :style="recognitionStyle"
    >
      <span
        v-for="handle in resizeHandles"
        :key="`recognition-${handle}`"
        class="selection-handle recognition-handle"
        :class="`handle-${handle}`"
        aria-hidden="true"
      />
    </div>

    <div v-if="selection" class="selection-frame" :style="selectionStyle">
      <span
        v-if="preferences?.showSelectionSize"
        class="selection-size"
        :class="{ below: selection.y < 48 }"
      >
        {{ selectionPixelSize.width }} × {{ selectionPixelSize.height }} px
      </span>
      <button
        v-for="handle in resizeHandles"
        v-show="!longScreenshotCanvas"
        :key="handle"
        type="button"
        class="selection-handle"
        :class="`handle-${handle}`"
        :aria-label="`调整选区 ${handle}`"
        @pointerdown.stop="startResizeSelection(handle, $event)"
      />
    </div>

    <div
      v-show="selection"
      ref="fabricHost"
      class="fabric-host"
      :class="{
        movable: activeTool === 'select' && !longScreenshotCanvas,
        'text-editing': activeTool === 'text',
      }"
      :style="selectionStyle"
      @pointerdown.capture="handleFabricHostPointerDown"
    >
      <canvas ref="fabricCanvasElement" />
      <div
        v-for="annotation in nativeTextAnnotations"
        :key="annotation.id"
        class="native-text-annotation"
        :class="{ editable: activeTool === 'text' }"
        :style="resolveNativeTextBoxStyle(annotation)"
        role="button"
        tabindex="-1"
        :aria-label="`重新编辑文字：${annotation.text}`"
        @pointerdown.stop
        @click.stop="editNativeTextAnnotation(annotation)"
      >
        <textarea
          class="native-text-input native-text-annotation-input"
          :value="annotation.text"
          :style="resolveNativeTextFormatStyle(annotation.format)"
          aria-hidden="true"
          tabindex="-1"
          readonly
          wrap="off"
        />
      </div>
      <div
        v-if="nativeTextEditor"
        class="native-text-editor"
        :class="{ moving: nativeTextTransform?.type === 'move' }"
        :style="nativeTextEditorStyle"
        @pointerdown.stop
      >
        <textarea
          ref="nativeTextInput"
          class="native-text-input"
          :value="nativeTextEditor.text"
          :style="nativeTextInputStyle"
          aria-label="输入截图文字"
          wrap="off"
          @input="handleNativeTextInput"
        />
        <span
          v-for="edge in nativeTextMoveEdges"
          :key="edge"
          class="native-text-drag-edge"
          :class="`native-text-drag-edge-${edge}`"
          aria-hidden="true"
          @pointerdown="startNativeTextMove"
          @pointermove="updateNativeTextTransform"
          @pointerup="finishNativeTextTransform"
          @pointercancel="finishNativeTextTransform"
        />
        <button
          type="button"
          class="native-text-control close-control"
          title="删除文字"
          aria-label="删除文字"
          @click="closeNativeTextEditor"
        >
          ×
        </button>
        <button
          type="button"
          class="native-text-control rotate-control"
          title="旋转文字"
          aria-label="旋转文字"
          @pointerdown="startNativeTextTransform('rotate', $event)"
          @pointermove="updateNativeTextTransform"
          @pointerup="finishNativeTextTransform"
          @pointercancel="finishNativeTextTransform"
        >
          ↻
        </button>
        <button
          v-for="handle in nativeTextScaleHandles"
          :key="handle"
          type="button"
          class="native-text-control scale-control"
          :class="`scale-control-${handle}`"
          title="缩放文字"
          :aria-label="`从 ${handle} 控制点缩放文字`"
          @pointerdown="startNativeTextTransform('scale', $event)"
          @pointermove="updateNativeTextTransform"
          @pointerup="finishNativeTextTransform"
          @pointercancel="finishNativeTextTransform"
        />
      </div>
    </div>

    <div
      v-show="isMagnifierVisible"
      class="magnifier"
      :style="magnifierStyle"
      aria-hidden="true"
    >
      <canvas ref="magnifierCanvas" class="magnifier-preview" />
      <div v-if="magnifierSample" class="magnifier-info">
        <span>({{ magnifierSample.x }}, {{ magnifierSample.y }})</span>
        <span class="magnifier-rgb-row">
          <span
            class="magnifier-color-swatch"
            :style="{ background: magnifierSample.color }"
          />
          <span>{{ magnifierSample.rgbText }}</span>
        </span>
        <span>{{ magnifierSample.color }}</span>
        <span>按 C 复制颜色值</span>
      </div>
    </div>

    <div
      v-if="isToolbarVisible"
      ref="toolbarPositioner"
      class="toolbar-positioner"
      :class="{
        'panel-below': opensColorPanelBelow,
        'has-config-toolbar': hasAnnotationConfigToolbar,
      }"
      :style="toolbarStyle"
      @pointerdown.stop
    >
      <ScreenshotToolbar
        :tool="activeTool"
        :color="activeAnnotationColor"
        :busy="isBusy"
        :shape-tool="shapeFormatting.tool"
        @select-tool="selectTool"
        @select-shape="selectShapeTool"
        @update-color="updateActiveToolColor"
        @undo="undo"
        @redo="redo"
        @long-capture="startLongCapture"
        @output="outputScreenshot"
        @cancel="cancelScreenshot"
      />
      <ScreenshotShapeToolbar
        v-if="activeTool === 'rectangle' || activeTool === 'circle'"
        :format="shapeFormatting"
        @update="updateShapeFormatting"
      />
      <ScreenshotStrokeToolbar
        v-else-if="activeTool === 'line'"
        tool="line"
        :format="lineFormatting"
        @update="updateLineFormatting"
      />
      <ScreenshotStrokeToolbar
        v-else-if="activeTool === 'pen'"
        tool="pen"
        :format="penFormatting"
        @update="updatePenFormatting"
      />
      <ScreenshotMosaicToolbar
        v-else-if="activeTool === 'mosaic'"
        :format="mosaicFormatting"
        @update="updateMosaicFormatting"
      />
      <ScreenshotTextToolbar
        v-else-if="activeTool === 'text'"
        :format="textFormatting"
        @update="updateTextFormatting"
      />
    </div>

    <div v-if="statusMessage" class="status-message" role="status">
      <span v-if="isBusy" class="status-spinner" />
      {{ statusMessage }}
    </div>
  </main>
</template>

<script setup lang="ts">
/** 全屏截图遮罩：负责选区、Canvas 底图、Fabric 标注、长截图拼接和输出。 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type CSSProperties,
} from 'vue'
import type {
  Canvas as FabricCanvas,
  FabricImage,
  FabricObject,
  IText,
  TPointerEvent,
} from 'fabric'
import type {
  ScreenshotOutputAction,
  ScreenshotRecognitionTarget,
  ScreenshotRectangle,
  ScreenshotSessionView,
} from '@shared/screenshot'
import {
  loadScreenshotImage,
  stitchLongScreenshotFrames,
} from '@/utils/screenshotLongStitch'
import ScreenshotToolbar from './screenshot/ScreenshotToolbar.vue'
import ScreenshotMosaicToolbar from './screenshot/ScreenshotMosaicToolbar.vue'
import ScreenshotShapeToolbar from './screenshot/ScreenshotShapeToolbar.vue'
import ScreenshotStrokeToolbar from './screenshot/ScreenshotStrokeToolbar.vue'
import ScreenshotTextToolbar from './screenshot/ScreenshotTextToolbar.vue'
import type {
  ScreenshotAnnotationTool,
  ScreenshotMosaicFormatting,
  ScreenshotShapeFormatting,
  ScreenshotShapeTool,
  ScreenshotStrokeFormatting,
  ScreenshotTextFormatting,
} from './screenshot/types'

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
type SelectionInteraction = 'create' | 'move' | 'resize'

interface InteractionState {
  type: SelectionInteraction
  startX: number
  startY: number
  initial: ScreenshotRectangle
  handle?: ResizeHandle
  recognitionTarget?: ScreenshotRecognitionTarget
}

interface MagnifierSample {
  x: number
  y: number
  color: string
  rgbText: string
}

interface NativeTextEditorState {
  x: number
  y: number
  width: number
  height: number
  scale: number
  rotation: number
  text: string
}

interface NativeTextAnnotationState extends NativeTextEditorState {
  id: number
  format: ScreenshotTextFormatting
}

interface ScreenshotHistorySnapshot {
  fabric: ReturnType<FabricCanvas['toJSON']>
  textAnnotations: NativeTextAnnotationState[]
  nextTextAnnotationId: number
}

interface ActiveMosaicStroke {
  object: FabricImage & ScreenshotFabricObject
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  pattern: CanvasPattern
  brushSize: number
  lastPoint: { x: number; y: number }
  bounds: { left: number; top: number; right: number; bottom: number }
}

interface ActiveMosaicArea {
  object: FabricImage & ScreenshotFabricObject
  source: HTMLCanvasElement
  bounds: ScreenshotRectangle
}

interface NativeTextPointerTransformState {
  type: 'scale' | 'rotate'
  startX: number
  startY: number
  startScale: number
  startRotation: number
  originX: number
  originY: number
}

interface NativeTextMoveState {
  type: 'move'
  startX: number
  startY: number
  startEditorX: number
  startEditorY: number
  hostWidth: number
  hostHeight: number
  moved: boolean
}

type NativeTextTransformState = NativeTextPointerTransformState | NativeTextMoveState

type NativeTextScaleHandle = 'nw' | 'sw' | 'se'
type NativeTextMoveEdge = 'top' | 'right' | 'bottom' | 'left'

type ScreenshotFabricObject = FabricObject & {
  screenshotTool?: ScreenshotAnnotationTool
  serialNumber?: number
}

type FabricRuntime = typeof import('fabric')
type ToolbarPlacement = 'below' | 'above' | 'right' | 'left' | 'fullscreen'

const sessionId = new URLSearchParams(window.location.search).get('sessionId') ?? ''
const rootElement = ref<HTMLElement>()
const backgroundCanvas = ref<HTMLCanvasElement>()
const magnifierCanvas = ref<HTMLCanvasElement>()
const magnifierSample = ref<MagnifierSample>()
const fabricHost = ref<HTMLElement>()
const fabricCanvasElement = ref<HTMLCanvasElement>()
const nativeTextInput = ref<HTMLTextAreaElement>()
const toolbarPositioner = ref<HTMLElement>()
const session = ref<ScreenshotSessionView>()
const preferences = computed(() => session.value?.preferences)
const selection = ref<ScreenshotRectangle>()
const hoveredRecognitionTarget = ref<ScreenshotRecognitionTarget>()
const selectionResetTarget = ref<ScreenshotRecognitionTarget>()
const interaction = ref<InteractionState>()
const isToolbarVisible = computed(() => Boolean(selection.value && !interaction.value))
const pointerPosition = ref({ x: -1, y: -1 })
const sourceImage = ref<HTMLImageElement>()
const longScreenshotCanvas = ref<HTMLCanvasElement>()
const activeTool = ref<ScreenshotAnnotationTool>('select')
const defaultAnnotationColor = ref('#ef4444')
const shapeFormatting = ref<ScreenshotShapeFormatting>({
  tool: 'rectangle',
  filled: false,
  strokeWidth: 3,
  color: '#ef4444',
})
const lineFormatting = ref<ScreenshotStrokeFormatting>({
  strokeWidth: 3,
  color: '#ef4444',
})
const penFormatting = ref<ScreenshotStrokeFormatting>({
  strokeWidth: 3,
  color: '#ef4444',
})
const mosaicFormatting = ref<ScreenshotMosaicFormatting>({
  mode: 'area',
  brushSize: 17,
  strength: 3,
})
const textFormatting = ref<ScreenshotTextFormatting>({
  bold: false,
  italic: false,
  outline: false,
  fontFamily: 'Microsoft YaHei UI, PingFang SC, sans-serif',
  fontSize: 24,
  color: '#ef4444',
})
const activeAnnotationColor = computed(() => {
  if (activeTool.value === 'rectangle' || activeTool.value === 'circle') {
    return shapeFormatting.value.color
  }
  if (activeTool.value === 'line') return lineFormatting.value.color
  if (activeTool.value === 'pen') return penFormatting.value.color
  if (activeTool.value === 'text') return textFormatting.value.color
  return defaultAnnotationColor.value
})
const activeTextEditor = shallowRef<IText>()
const nativeTextEditor = ref<NativeTextEditorState>()
const nativeTextTransform = ref<NativeTextTransformState>()
const nativeTextAnnotations = ref<NativeTextAnnotationState[]>([])
let nativeTextSourceObject: IText | undefined
let nativeTextSourceAnnotation: NativeTextAnnotationState | undefined
let nextNativeTextAnnotationId = 1
const isBusy = ref(false)
const statusMessage = ref('')
const isDrawingShape = ref(false)
const serialNumber = ref(1)
const history = ref<string[]>([])
const historyIndex = ref(-1)
const toolbarSize = ref({ width: 650, height: 46 })
const viewportSize = ref({ width: window.innerWidth, height: window.innerHeight })
const resizeHandles: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const nativeTextScaleHandles: NativeTextScaleHandle[] = ['nw', 'sw', 'se']
const nativeTextMoveEdges: NativeTextMoveEdge[] = ['top', 'right', 'bottom', 'left']
const MAGNIFIER_WIDTH = 184
const MAGNIFIER_HEIGHT = 218
const MAGNIFIER_PREVIEW_HEIGHT = 126
// 输入框的边框与内边距总和，用于在 DOM 文字和 Fabric 文字之间保持位置一致。
const NATIVE_TEXT_INSET_X = 6
const NATIVE_TEXT_INSET_Y = 4
// Fabric 对完全空的 IText 不绘制稳定光标，使用不可见空格撑起首次输入区域。
const TEXT_EDITOR_SENTINEL = '\u00a0'

const nativeTextEditorStyle = computed<CSSProperties>(() => {
  const editor = nativeTextEditor.value
  if (!editor) return {}
  return resolveNativeTextBoxStyle(editor)
})

function resolveNativeTextBoxStyle(editor: NativeTextEditorState): CSSProperties {
  return {
    left: `${editor.x}px`,
    top: `${editor.y}px`,
    width: `${editor.width}px`,
    height: `${editor.height}px`,
    transform: `rotate(${editor.rotation}deg) scale(${editor.scale})`,
  }
}

const nativeTextInputStyle = computed<CSSProperties>(() => {
  return resolveNativeTextFormatStyle(textFormatting.value)
})

function resolveNativeTextFormatStyle(format: ScreenshotTextFormatting): CSSProperties {
  return {
    color: format.color,
    caretColor: format.color,
    fontFamily: format.fontFamily,
    fontSize: `${format.fontSize}px`,
    fontWeight: format.bold ? '700' : '400',
    fontStyle: format.italic ? 'italic' : 'normal',
    WebkitTextStroke: format.outline
      ? `${Math.max(1, format.fontSize / 18)}px ${resolveTextOutlineColor(format.color)}`
      : '0 transparent',
  }
}

let fabricCanvas: FabricCanvas | undefined
let fabricRuntime: FabricRuntime | undefined
let fabricRuntimePromise: Promise<FabricRuntime> | undefined
let activeShape: ScreenshotFabricObject | undefined
let activeMosaicStroke: ActiveMosaicStroke | undefined
let activeMosaicArea: ActiveMosaicArea | undefined
let mosaicSourceCanvas: HTMLCanvasElement | undefined
let shapeStart = { x: 0, y: 0 }
let isRestoringHistory = false
let statusClearTimer: number | undefined
let removeRecognitionTargetsListener: (() => void) | undefined
let toolbarResizeObserver: ResizeObserver | undefined

const pixelSampleCanvas = document.createElement('canvas')
pixelSampleCanvas.width = 1
pixelSampleCanvas.height = 1

const selectionStyle = computed<CSSProperties>(() => {
  const value = selection.value
  if (!value) return {}
  return {
    left: `${value.x}px`,
    top: `${value.y}px`,
    width: `${value.width}px`,
    height: `${value.height}px`,
  }
})

const recognitionStyle = computed<CSSProperties>(() => {
  const value = hoveredRecognitionTarget.value?.bounds
  if (!value) return {}
  return {
    left: `${value.x}px`,
    top: `${value.y}px`,
    width: `${value.width}px`,
    height: `${value.height}px`,
  }
})

const selectionPixelSize = computed(() => {
  if (longScreenshotCanvas.value) {
    return {
      width: longScreenshotCanvas.value.width,
      height: longScreenshotCanvas.value.height,
    }
  }
  const value = selection.value
  const view = session.value
  if (!value || !view) return { width: 0, height: 0 }
  return {
    width: Math.round((value.width / window.innerWidth) * view.imageSize.width),
    height: Math.round((value.height / window.innerHeight) * view.imageSize.height),
  }
})

const toolbarLayout = computed<{
  placement: ToolbarPlacement
  opensColorPanelBelow: boolean
  style: CSSProperties
}>(() => {
  const value = selection.value
  if (!value) {
    return { placement: 'below', opensColorPanelBelow: false, style: {} }
  }
  const viewportWidth = viewportSize.value.width
  const viewportHeight = viewportSize.value.height
  const screenMargin = 0
  const selectionGap = 2
  const width = Math.min(toolbarSize.value.width, viewportWidth - screenMargin * 2)
  const height = toolbarSize.value.height
  // 默认与选区右边缘对齐，空间不足时限制在当前屏幕可见范围内。
  const left = clamp(
    value.x + value.width - width,
    screenMargin,
    viewportWidth - width - screenMargin,
  )
  const selectionBottom = value.y + value.height
  const selectionRight = value.x + value.width
  const belowTop = selectionBottom + selectionGap
  const aboveTop = value.y - height - selectionGap
  let placement: ToolbarPlacement = 'below'
  let top = belowTop
  let resolvedLeft = left

  if (belowTop + height > viewportHeight - screenMargin) {
    if (aboveTop >= screenMargin) {
      placement = 'above'
      top = aboveTop
    } else if (selectionRight + selectionGap + width <= viewportWidth - screenMargin) {
      placement = 'right'
      resolvedLeft = selectionRight + selectionGap
      top = clamp(
        selectionBottom - height,
        screenMargin,
        viewportHeight - height - screenMargin,
      )
    } else if (value.x - selectionGap - width >= screenMargin) {
      placement = 'left'
      resolvedLeft = value.x - width - selectionGap
      top = clamp(
        selectionBottom - height,
        screenMargin,
        viewportHeight - height - screenMargin,
      )
    } else {
      // 四周都无法完整容纳时保持原始尺寸，固定到屏幕右下角，禁止缩放工具栏。
      const viewportMargin = 8
      placement = 'fullscreen'
      resolvedLeft = Math.max(0, viewportWidth - width - viewportMargin)
      top = Math.max(0, viewportHeight - height - viewportMargin)
    }
  }

  return {
    placement,
    opensColorPanelBelow:
      placement === 'above' ||
      ((placement === 'left' || placement === 'right') && top < 220),
    style: {
      left: `${resolvedLeft}px`,
      top: `${top}px`,
      maxWidth: `${viewportWidth - screenMargin * 2}px`,
    },
  }
})

const toolbarStyle = computed(() => toolbarLayout.value.style)

const opensColorPanelBelow = computed(() => toolbarLayout.value.opensColorPanelBelow)

const hasAnnotationConfigToolbar = computed(() =>
  ['rectangle', 'circle', 'line', 'pen', 'mosaic', 'text'].includes(
    activeTool.value,
  ),
)

const magnifierStyle = computed<CSSProperties>(() => {
  const preferredLeft = pointerPosition.value.x + 18
  const preferredTop = pointerPosition.value.y + 18
  return {
    left: `${preferredLeft + MAGNIFIER_WIDTH > window.innerWidth
      ? pointerPosition.value.x - MAGNIFIER_WIDTH - 18
      : preferredLeft}px`,
    top: `${preferredTop + MAGNIFIER_HEIGHT > window.innerHeight
      ? pointerPosition.value.y - MAGNIFIER_HEIGHT - 18
      : preferredTop}px`,
  }
})

const isMagnifierVisible = computed(
  () =>
    Boolean(preferences.value?.magnifierEnabled) &&
    !isBusy.value &&
    !longScreenshotCanvas.value &&
    activeTool.value !== 'text' &&
    pointerPosition.value.x >= 0,
)

watch(selection, async () => {
  mosaicSourceCanvas = undefined
  drawBackground()
  await nextTick()
  resizeFabricCanvas()
}, { deep: true })

watch(hoveredRecognitionTarget, drawBackground, { deep: true })

watch(activeTool, (tool) => configureFabricTool(tool))

watch(
  () => isToolbarVisible.value,
  async (visible) => {
    toolbarResizeObserver?.disconnect()
    if (!visible) return
    await nextTick()
    const element = toolbarPositioner.value
    if (!element) return
    const updateToolbarSize = () => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      if (
        toolbarSize.value.width === width &&
        toolbarSize.value.height === height
      ) {
        return
      }
      toolbarSize.value = { width, height }
    }
    updateToolbarSize()
    toolbarResizeObserver = new ResizeObserver(updateToolbarSize)
    toolbarResizeObserver.observe(element)
  },
)

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum)
}

function normalizeRectangle(startX: number, startY: number, endX: number, endY: number) {
  return {
    x: Math.min(startX, endX),
    y: Math.min(startY, endY),
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY),
  }
}

function resolveSelectionResetTarget(target?: ScreenshotRecognitionTarget) {
  if (target?.kind === 'window') return target
  const screenTarget =
    target?.kind === 'screen'
      ? target
      : session.value?.recognitionTargets.find((candidate) => candidate.kind === 'screen')
  const workArea = session.value?.displayWorkArea
  if (!screenTarget || !workArea) return screenTarget
  return { ...screenTarget, bounds: { ...workArea } }
}

function isSameRectangle(left: ScreenshotRectangle, right: ScreenshotRectangle) {
  const tolerance = 0.5
  return (
    Math.abs(left.x - right.x) <= tolerance &&
    Math.abs(left.y - right.y) <= tolerance &&
    Math.abs(left.width - right.width) <= tolerance &&
    Math.abs(left.height - right.height) <= tolerance
  )
}

function handleSelectionPointerDown(event: PointerEvent) {
  if (event.button !== 0 || isBusy.value || longScreenshotCanvas.value) return
  const target = event.target as HTMLElement
  if (target.closest('.screenshot-toolbar, .fabric-host, .selection-handle')) {
    return
  }
  event.preventDefault()
  rootElement.value?.setPointerCapture(event.pointerId)
  disposeFabricCanvas()
  if (!hoveredRecognitionTarget.value) {
    updateRecognitionTarget(event.clientX, event.clientY)
  }
  const recognitionTarget = hoveredRecognitionTarget.value
  selectionResetTarget.value = resolveSelectionResetTarget(recognitionTarget)
  selection.value = recognitionTarget
    ? { ...recognitionTarget.bounds }
    : { x: event.clientX, y: event.clientY, width: 0, height: 0 }
  hoveredRecognitionTarget.value = undefined
  interaction.value = {
    type: 'create',
    startX: event.clientX,
    startY: event.clientY,
    initial: { ...selection.value },
    recognitionTarget,
  }
}

function handleRootPointerMove(event: PointerEvent) {
  pointerPosition.value = { x: event.clientX, y: event.clientY }
  updateMagnifier(event.clientX, event.clientY)
  const state = interaction.value
  if (!state) {
    if (!selection.value) updateRecognitionTarget(event.clientX, event.clientY)
    return
  }
  if (!selection.value) return

  if (state.type === 'create') {
    if (
      state.recognitionTarget &&
      Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < 4
    ) {
      return
    }
    state.recognitionTarget = undefined
    let endX = clamp(event.clientX, 0, window.innerWidth)
    let endY = clamp(event.clientY, 0, window.innerHeight)
    if (event.shiftKey) {
      const directionX = Math.sign(endX - state.startX || 1)
      const directionY = Math.sign(endY - state.startY || 1)
      const availableWidth = directionX > 0 ? window.innerWidth - state.startX : state.startX
      const availableHeight = directionY > 0 ? window.innerHeight - state.startY : state.startY
      const requestedSize = Math.max(
        Math.abs(endX - state.startX),
        Math.abs(endY - state.startY),
      )
      const size = Math.min(requestedSize, availableWidth, availableHeight)
      endX = state.startX + directionX * size
      endY = state.startY + directionY * size
    }
    selection.value = normalizeRectangle(state.startX, state.startY, endX, endY)
    constrainSelection()
    return
  }

  if (state.type === 'move') {
    selection.value = {
      ...state.initial,
      x: clamp(
        state.initial.x + event.clientX - state.startX,
        0,
        window.innerWidth - state.initial.width,
      ),
      y: clamp(
        state.initial.y + event.clientY - state.startY,
        0,
        window.innerHeight - state.initial.height,
      ),
    }
    return
  }

  resizeSelection(event, state)
}

async function handleSelectionPointerUp(event: PointerEvent) {
  if (!interaction.value) return
  rootElement.value?.releasePointerCapture(event.pointerId)
  interaction.value = undefined
  if (!selection.value || selection.value.width < 8 || selection.value.height < 8) {
    selection.value = undefined
    updateRecognitionTarget(event.clientX, event.clientY)
    return
  }
  await nextTick()
  await initializeFabricCanvas()
}

function updateRecognitionTarget(clientX: number, clientY: number) {
  const targets = session.value?.recognitionTargets ?? []
  hoveredRecognitionTarget.value = targets.find(({ bounds }) =>
    clientX >= bounds.x &&
    clientY >= bounds.y &&
    clientX < bounds.x + bounds.width &&
    clientY < bounds.y + bounds.height,
  )
}

function startMoveSelection(event: PointerEvent) {
  if (
    event.button !== 0 ||
    !selection.value ||
    isBusy.value ||
    longScreenshotCanvas.value
  ) {
    return
  }
  event.preventDefault()
  rootElement.value?.setPointerCapture(event.pointerId)
  interaction.value = {
    type: 'move',
    startX: event.clientX,
    startY: event.clientY,
    initial: { ...selection.value },
  }
}

function handleFabricHostPointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (target.closest('.native-text-editor, .native-text-annotation')) return
  if (activeTool.value === 'select') {
    event.stopPropagation()
    startMoveSelection(event)
    return
  }
  if (activeTool.value !== 'text') return
  // 已有文字交给 Fabric 重新打开，空白区域直接创建输入框，避免画布抢走焦点。
  const existingText = fabricCanvas?.findTarget(event)
  if (existingText) return
  event.preventDefault()
  event.stopPropagation()
  startNativeTextEditor(event)
}

function startNativeTextEditor(event: { clientX: number; clientY: number }) {
  const host = fabricHost.value
  if (!host) return
  if (nativeTextEditor.value) commitNativeTextEditor()
  nativeTextSourceObject = undefined
  nativeTextSourceAnnotation = undefined
  const bounds = host.getBoundingClientRect()
  nativeTextEditor.value = {
    x: clamp(event.clientX - bounds.left, 0, Math.max(0, bounds.width - 48)),
    y: clamp(event.clientY - bounds.top, 0, Math.max(0, bounds.height - 38)),
    width: 48,
    height: Math.max(38, textFormatting.value.fontSize * 1.5),
    scale: 1,
    rotation: 0,
    text: '',
  }
  focusNativeTextInput()
}

function focusNativeTextInput() {
  void nextTick(() => {
    window.requestAnimationFrame(() => {
      const input = nativeTextInput.value
      if (!input) return
      input.focus({ preventScroll: true })
      const caretPosition = input.value.length
      input.setSelectionRange(caretPosition, caretPosition)
    })
  })
}

function handleNativeTextInput(event: Event) {
  const editor = nativeTextEditor.value
  if (!editor) return
  editor.text = (event.target as HTMLTextAreaElement).value
  resizeNativeTextInput()
}

function resolveNativeTextContentPosition(editor: NativeTextEditorState) {
  const radians = (editor.rotation * Math.PI) / 180
  const offsetX = (NATIVE_TEXT_INSET_X - editor.width / 2) * editor.scale
  const offsetY = (NATIVE_TEXT_INSET_Y - editor.height / 2) * editor.scale
  return {
    x:
      editor.x +
      editor.width / 2 +
      offsetX * Math.cos(radians) -
      offsetY * Math.sin(radians),
    y:
      editor.y +
      editor.height / 2 +
      offsetX * Math.sin(radians) +
      offsetY * Math.cos(radians),
  }
}

function alignNativeTextContentPosition(
  editor: NativeTextEditorState,
  contentX: number,
  contentY: number,
) {
  const radians = (editor.rotation * Math.PI) / 180
  const offsetX = (NATIVE_TEXT_INSET_X - editor.width / 2) * editor.scale
  const offsetY = (NATIVE_TEXT_INSET_Y - editor.height / 2) * editor.scale
  const rotatedOffsetX = offsetX * Math.cos(radians) - offsetY * Math.sin(radians)
  const rotatedOffsetY = offsetX * Math.sin(radians) + offsetY * Math.cos(radians)
  editor.x = contentX - rotatedOffsetX - editor.width / 2
  editor.y = contentY - rotatedOffsetY - editor.height / 2
}

function resizeNativeTextInput(preserveTextPosition = false) {
  void nextTick(() => {
    const input = nativeTextInput.value
    const editor = nativeTextEditor.value
    if (!input || !editor) return
    const contentPosition = preserveTextPosition
      ? resolveNativeTextContentPosition(editor)
      : undefined
    // 先移除当前外框尺寸的影响，再读取由真实文字内容撑起的滚动尺寸。
    input.style.width = '1px'
    input.style.height = '1px'
    const contentWidth = input.scrollWidth + 2
    const contentHeight = input.scrollHeight + 2
    input.style.width = ''
    input.style.height = ''
    editor.width = clamp(contentWidth, 48, 620)
    editor.height = clamp(contentHeight, 38, 360)
    if (contentPosition) {
      alignNativeTextContentPosition(editor, contentPosition.x, contentPosition.y)
    }
  })
}

function closeNativeTextEditor() {
  const sourceObject = nativeTextSourceObject
  const sourceAnnotation = nativeTextSourceAnnotation
  nativeTextEditor.value = undefined
  nativeTextTransform.value = undefined
  nativeTextSourceObject = undefined
  nativeTextSourceAnnotation = undefined
  if (sourceObject || sourceAnnotation) {
    recordHistory()
    fabricCanvas?.requestRenderAll()
  }
}

function commitNativeTextEditor() {
  const editor = nativeTextEditor.value
  if (!editor) return
  const sourceObject = nativeTextSourceObject
  const sourceAnnotation = nativeTextSourceAnnotation
  nativeTextEditor.value = undefined
  nativeTextTransform.value = undefined
  nativeTextSourceObject = undefined
  nativeTextSourceAnnotation = undefined
  if (!editor.text) {
    if (sourceObject || sourceAnnotation) {
      recordHistory()
      fabricCanvas?.requestRenderAll()
    }
    return
  }
  nativeTextAnnotations.value.push({
    ...editor,
    id: sourceAnnotation?.id ?? nextNativeTextAnnotationId++,
    format: { ...textFormatting.value },
  })
  recordHistory()
  if (sourceObject) fabricCanvas?.requestRenderAll()
}

function startNativeTextTransform(
  type: NativeTextPointerTransformState['type'],
  event: PointerEvent,
) {
  const editor = nativeTextEditor.value
  const host = fabricHost.value
  if (!editor || !host) return
  event.preventDefault()
  event.stopPropagation()
  const control = event.currentTarget as HTMLElement
  control.setPointerCapture(event.pointerId)
  const hostBounds = host.getBoundingClientRect()
  // 缩放和旋转统一围绕文字框中心，避免旋转时文字位置产生偏移。
  const originX = hostBounds.left + editor.x + editor.width / 2
  const originY = hostBounds.top + editor.y + editor.height / 2
  nativeTextTransform.value = {
    type,
    startX: event.clientX,
    startY: event.clientY,
    startScale: editor.scale,
    startRotation: editor.rotation,
    originX,
    originY,
  }
}

function startNativeTextMove(event: PointerEvent) {
  const editor = nativeTextEditor.value
  const host = fabricHost.value
  if (event.button !== 0 || !editor || !host) return
  event.preventDefault()
  event.stopPropagation()
  const edge = event.currentTarget as HTMLElement
  edge.setPointerCapture(event.pointerId)
  const hostBounds = host.getBoundingClientRect()
  nativeTextTransform.value = {
    type: 'move',
    startX: event.clientX,
    startY: event.clientY,
    startEditorX: editor.x,
    startEditorY: editor.y,
    hostWidth: hostBounds.width,
    hostHeight: hostBounds.height,
    moved: false,
  }
}

function updateNativeTextTransform(event: PointerEvent) {
  const editor = nativeTextEditor.value
  const transform = nativeTextTransform.value
  if (!editor || !transform) return
  if (transform.type === 'move') {
    const deltaX = event.clientX - transform.startX
    const deltaY = event.clientY - transform.startY
    if (!transform.moved && Math.hypot(deltaX, deltaY) < 4) return
    transform.moved = true
    event.preventDefault()
    editor.x = clamp(
      transform.startEditorX + deltaX,
      0,
      Math.max(0, transform.hostWidth - editor.width),
    )
    editor.y = clamp(
      transform.startEditorY + deltaY,
      0,
      Math.max(0, transform.hostHeight - editor.height),
    )
    return
  }
  event.preventDefault()
  if (transform.type === 'scale') {
    const startDistance = Math.max(
      1,
      Math.hypot(transform.startX - transform.originX, transform.startY - transform.originY),
    )
    const currentDistance = Math.hypot(
      event.clientX - transform.originX,
      event.clientY - transform.originY,
    )
    editor.scale = clamp(transform.startScale * (currentDistance / startDistance), 0.5, 4)
    return
  }
  const startAngle = Math.atan2(
    transform.startY - transform.originY,
    transform.startX - transform.originX,
  )
  const currentAngle = Math.atan2(
    event.clientY - transform.originY,
    event.clientX - transform.originX,
  )
  editor.rotation = transform.startRotation + ((currentAngle - startAngle) * 180) / Math.PI
}

function finishNativeTextTransform(event: PointerEvent) {
  const control = event.currentTarget as HTMLElement
  if (control.hasPointerCapture(event.pointerId)) {
    control.releasePointerCapture(event.pointerId)
  }
  nativeTextTransform.value = undefined
}

function startResizeSelection(handle: ResizeHandle, event: PointerEvent) {
  if (event.button !== 0 || !selection.value) return
  rootElement.value?.setPointerCapture(event.pointerId)
  interaction.value = {
    type: 'resize',
    startX: event.clientX,
    startY: event.clientY,
    initial: { ...selection.value },
    handle,
  }
}

function resizeSelection(event: PointerEvent, state: InteractionState) {
  if (!state.handle) return
  const initial = state.initial
  const deltaX = event.clientX - state.startX
  const deltaY = event.clientY - state.startY
  let left = initial.x
  let top = initial.y
  let right = initial.x + initial.width
  let bottom = initial.y + initial.height

  if (state.handle.includes('w')) left += deltaX
  if (state.handle.includes('e')) right += deltaX
  if (state.handle.includes('n')) top += deltaY
  if (state.handle.includes('s')) bottom += deltaY

  if (event.shiftKey && state.handle.length === 2) {
    const ratio = initial.width / initial.height
    const anchorX = state.handle.includes('w') ? initial.x + initial.width : initial.x
    const anchorY = state.handle.includes('n') ? initial.y + initial.height : initial.y
    const directionX = state.handle.includes('w') ? -1 : 1
    const directionY = state.handle.includes('n') ? -1 : 1
    let width = Math.abs(clamp(event.clientX, 0, window.innerWidth) - anchorX)
    let height = Math.abs(clamp(event.clientY, 0, window.innerHeight) - anchorY)
    if (width / Math.max(height, 1) > ratio) {
      height = width / ratio
    } else {
      width = height * ratio
    }
    const maximumWidth = directionX > 0 ? window.innerWidth - anchorX : anchorX
    const maximumHeight = directionY > 0 ? window.innerHeight - anchorY : anchorY
    const scale = Math.min(
      1,
      maximumWidth / Math.max(width, 1),
      maximumHeight / Math.max(height, 1),
    )
    width *= scale
    height *= scale
    left = directionX > 0 ? anchorX : anchorX - width
    right = directionX > 0 ? anchorX + width : anchorX
    top = directionY > 0 ? anchorY : anchorY - height
    bottom = directionY > 0 ? anchorY + height : anchorY
  }

  selection.value = normalizeRectangle(
    clamp(left, 0, window.innerWidth),
    clamp(top, 0, window.innerHeight),
    clamp(right, 0, window.innerWidth),
    clamp(bottom, 0, window.innerHeight),
  )
  constrainSelection()
}

function constrainSelection() {
  if (!selection.value) return
  const value = selection.value
  value.x = clamp(value.x, 0, window.innerWidth)
  value.y = clamp(value.y, 0, window.innerHeight)
  value.width = Math.min(value.width, window.innerWidth - value.x)
  value.height = Math.min(value.height, window.innerHeight - value.y)
}

function drawBackground() {
  const canvas = backgroundCanvas.value
  const image = sourceImage.value
  if (!canvas || !image) return
  const pixelRatio = window.devicePixelRatio || 1
  canvas.width = Math.round(window.innerWidth * pixelRatio)
  canvas.height = Math.round(window.innerHeight * pixelRatio)
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  const context = canvas.getContext('2d')
  if (!context) return
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.drawImage(image, 0, 0, window.innerWidth, window.innerHeight)
  // 使用中性深色遮罩突出候选区域，避免蓝色偏色干扰截图内容判断。
  context.fillStyle = 'rgba(0, 0, 0, 0.52)'
  context.fillRect(0, 0, window.innerWidth, window.innerHeight)

  const value = selection.value ?? hoveredRecognitionTarget.value?.bounds
  if (!value) return
  if (longScreenshotCanvas.value) {
    context.drawImage(
      longScreenshotCanvas.value,
      value.x,
      value.y,
      value.width,
      value.height,
    )
    return
  }
  const sourceX = (value.x / window.innerWidth) * image.naturalWidth
  const sourceY = (value.y / window.innerHeight) * image.naturalHeight
  const sourceWidth = (value.width / window.innerWidth) * image.naturalWidth
  const sourceHeight = (value.height / window.innerHeight) * image.naturalHeight
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    value.x,
    value.y,
    value.width,
    value.height,
  )
}

function updateMagnifier(clientX: number, clientY: number) {
  const canvas = magnifierCanvas.value
  const image = sourceImage.value
  if (!canvas || !image || !preferences.value?.magnifierEnabled || longScreenshotCanvas.value) return
  const pixelRatio = window.devicePixelRatio || 1
  const width = MAGNIFIER_WIDTH
  const previewHeight = MAGNIFIER_PREVIEW_HEIGHT
  canvas.width = Math.round(width * pixelRatio)
  canvas.height = Math.round(previewHeight * pixelRatio)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return
  context.setTransform(
    canvas.width / width,
    0,
    0,
    canvas.height / previewHeight,
    0,
    0,
  )
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, width, previewHeight)
  context.fillStyle = '#202020'
  context.fillRect(0, 0, width, previewHeight)

  const sampledPixel = sampleSourcePixel(clientX, clientY)
  if (!sampledPixel) {
    magnifierSample.value = undefined
    return
  }
  const sourceX = sampledPixel.x
  const sourceY = sampledPixel.y
  const sampleColumns = 13
  const sampleRows = 9
  context.drawImage(
    image,
    sourceX - Math.floor(sampleColumns / 2),
    sourceY - Math.floor(sampleRows / 2),
    sampleColumns,
    sampleRows,
    0,
    0,
    width,
    previewHeight,
  )
  const cellWidth = width / sampleColumns
  const cellHeight = previewHeight / sampleRows
  const selectedLeft = Math.floor(sampleColumns / 2) * cellWidth
  const selectedTop = Math.floor(sampleRows / 2) * cellHeight
  context.strokeStyle = 'rgba(0, 0, 0, 0.86)'
  context.lineWidth = 3
  context.strokeRect(selectedLeft, selectedTop, cellWidth, cellHeight)
  context.strokeStyle = '#ffffff'
  context.lineWidth = 1
  context.strokeRect(selectedLeft + 1, selectedTop + 1, cellWidth - 2, cellHeight - 2)

  const red = Number.parseInt(sampledPixel.color.slice(1, 3), 16)
  const green = Number.parseInt(sampledPixel.color.slice(3, 5), 16)
  const blue = Number.parseInt(sampledPixel.color.slice(5, 7), 16)
  magnifierSample.value = {
    x: sourceX,
    y: sourceY,
    color: sampledPixel.color,
    rgbText: `${red}, ${green}, ${blue}`,
  }
}

function sampleSourcePixel(clientX: number, clientY: number) {
  const image = sourceImage.value
  if (!image || !image.naturalWidth || !image.naturalHeight) return undefined
  const x = Math.floor(
    clamp((clientX / window.innerWidth) * image.naturalWidth, 0, image.naturalWidth - 1),
  )
  const y = Math.floor(
    clamp((clientY / window.innerHeight) * image.naturalHeight, 0, image.naturalHeight - 1),
  )
  const context = pixelSampleCanvas.getContext('2d', { willReadFrequently: true })
  if (!context) return undefined
  context.clearRect(0, 0, 1, 1)
  context.drawImage(image, x, y, 1, 1, 0, 0, 1, 1)
  const pixel = context.getImageData(0, 0, 1, 1).data
  const color = `#${[pixel[0], pixel[1], pixel[2]]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase()
  return { x, y, color }
}

async function loadFabricRuntime() {
  if (!fabricRuntimePromise) {
    fabricRuntimePromise = import('fabric').then((runtime) => {
      fabricRuntime = runtime
      return runtime
    })
  }
  return fabricRuntimePromise
}

async function initializeFabricCanvas() {
  if (!selection.value || !fabricCanvasElement.value || fabricCanvas) return
  try {
    const runtime = await loadFabricRuntime()
    if (!selection.value || !fabricCanvasElement.value || fabricCanvas) return
    fabricCanvas = new runtime.Canvas(fabricCanvasElement.value, {
      selection: false,
      preserveObjectStacking: true,
      enableRetinaScaling: true,
      backgroundColor: 'transparent',
    })
  } catch {
    fabricRuntime = undefined
    fabricRuntimePromise = undefined
    showTemporaryStatus('标注工具加载失败，请重新选择区域后重试。')
    return
  }
  resizeFabricCanvas()
  fabricCanvas.on('mouse:down', handleFabricMouseDown)
  fabricCanvas.on('mouse:move', handleFabricMouseMove)
  fabricCanvas.on('mouse:up', handleFabricMouseUp)
  fabricCanvas.on('path:created', () => {
    const objects = fabricCanvas?.getObjects() ?? []
    const createdPath = objects[objects.length - 1] as ScreenshotFabricObject | undefined
    if (createdPath) createdPath.screenshotTool = 'pen'
    recordHistory()
  })
  fabricCanvas.on('object:modified', () => recordHistory())
  history.value = []
  historyIndex.value = -1
  recordHistory()
  configureFabricTool(activeTool.value)
}

function resizeFabricCanvas() {
  if (!fabricCanvas || !selection.value) return
  fabricCanvas.setDimensions({
    width: Math.max(1, Math.round(selection.value.width)),
    height: Math.max(1, Math.round(selection.value.height)),
  })
  fabricCanvas.calcOffset()
  fabricCanvas.requestRenderAll()
}

function disposeFabricCanvas() {
  if (fabricCanvas) void fabricCanvas.dispose()
  fabricCanvas = undefined
  activeShape = undefined
  activeMosaicStroke = undefined
  activeMosaicArea = undefined
  mosaicSourceCanvas = undefined
  isDrawingShape.value = false
  activeTextEditor.value = undefined
  nativeTextEditor.value = undefined
  nativeTextTransform.value = undefined
  nativeTextAnnotations.value = []
  nativeTextSourceObject = undefined
  nativeTextSourceAnnotation = undefined
  nextNativeTextAnnotationId = 1
  history.value = []
  historyIndex.value = -1
}

function selectTool(tool: ScreenshotAnnotationTool) {
  const nextTool = tool !== 'select' && activeTool.value === tool ? 'select' : tool
  if (nextTool !== 'text' && nativeTextEditor.value) commitNativeTextEditor()
  if (nextTool !== 'text' && activeTextEditor.value) {
    finishTextEditing(activeTextEditor.value)
  }
  activeTool.value = nextTool
  if (nextTool === 'text') showTemporaryStatus('请在截图区域单击并输入文字')
  if (
    nextTool !== 'select' &&
    preferences.value?.rememberLastTool &&
    preferences.value.lastAnnotationTool !== nextTool
  ) {
    void saveLastAnnotationTool(nextTool)
  }
}

function selectShapeTool(tool: ScreenshotShapeTool) {
  // 再次点击当前形状工具时回到选择模式，与其他标注工具保持一致。
  if (activeTool.value === tool) {
    selectTool('select')
    return
  }
  shapeFormatting.value = { ...shapeFormatting.value, tool }
  selectTool(tool)
}

function updateShapeFormatting(patch: Partial<ScreenshotShapeFormatting>) {
  const previousTool = shapeFormatting.value.tool
  shapeFormatting.value = { ...shapeFormatting.value, ...patch }
  if (patch.tool && patch.tool !== previousTool) {
    selectShapeTool(patch.tool)
    return
  }
  const target = resolveLatestFabricAnnotation(shapeFormatting.value.tool)
  const runtime = fabricRuntime
  if (!target || !runtime) return
  if (patch.color) applyFabricAnnotationColor(target, runtime, patch.color)
  if (patch.filled !== undefined) {
    target.set({
      fill: patch.filled ? shapeFormatting.value.color : 'transparent',
    })
  }
  if (patch.strokeWidth !== undefined) {
    target.set({ strokeWidth: patch.strokeWidth })
    target.setCoords()
  }
  fabricCanvas?.requestRenderAll()
  if (!isDrawingShape.value) recordHistory()
}

function updateStrokeFormatting(
  tool: 'line' | 'pen',
  formatting: typeof lineFormatting,
  patch: Partial<ScreenshotStrokeFormatting>,
) {
  formatting.value = { ...formatting.value, ...patch }
  if (tool === 'pen' && fabricCanvas?.freeDrawingBrush) {
    fabricCanvas.freeDrawingBrush.color = formatting.value.color
    fabricCanvas.freeDrawingBrush.width = formatting.value.strokeWidth
  }
  const target = resolveLatestFabricAnnotation(tool)
  const runtime = fabricRuntime
  if (!target || !runtime) return
  if (patch.color) applyFabricAnnotationColor(target, runtime, patch.color)
  if (patch.strokeWidth !== undefined) {
    target.set({ strokeWidth: patch.strokeWidth })
    target.setCoords()
  }
  fabricCanvas?.requestRenderAll()
  recordHistory()
}

function updateLineFormatting(patch: Partial<ScreenshotStrokeFormatting>) {
  updateStrokeFormatting('line', lineFormatting, patch)
}

function updatePenFormatting(patch: Partial<ScreenshotStrokeFormatting>) {
  updateStrokeFormatting('pen', penFormatting, patch)
}

function updateMosaicFormatting(patch: Partial<ScreenshotMosaicFormatting>) {
  mosaicFormatting.value = {
    mode: patch.mode ?? mosaicFormatting.value.mode,
    brushSize: clamp(
      patch.brushSize ?? mosaicFormatting.value.brushSize,
      8,
      64,
    ),
    strength: clamp(
      patch.strength ?? mosaicFormatting.value.strength,
      1,
      8,
    ),
  }
  if (patch.strength !== undefined) mosaicSourceCanvas = undefined
}

async function saveLastAnnotationTool(tool: ScreenshotAnnotationTool) {
  const view = session.value
  if (!view) return
  try {
    const snapshot = await window.desktopWorkspace.app.updateSettings({
      screenshotPreferences: {
        ...view.preferences,
        lastAnnotationTool: tool,
      },
    })
    session.value = {
      ...view,
      preferences: snapshot.settings.screenshotPreferences,
    }
  } catch {
    // 工具选择本身继续生效，记忆失败不会中断当前截图。
  }
}

function configureFabricTool(tool: ScreenshotAnnotationTool) {
  const runtime = fabricRuntime
  if (!fabricCanvas || !runtime) return
  fabricCanvas.isDrawingMode = tool === 'pen'
  fabricCanvas.selection = false
  fabricCanvas.defaultCursor =
    tool === 'select' ? 'move' : tool === 'text' ? 'text' : 'crosshair'
  fabricCanvas.hoverCursor = fabricCanvas.defaultCursor
  fabricCanvas.freeDrawingCursor = tool === 'text' ? 'text' : 'crosshair'
  const defaultCursor = fabricCanvas.defaultCursor
  fabricCanvas.forEachObject((object) => {
    const isEditableText =
      tool === 'text' &&
      object instanceof runtime.IText
    if (object instanceof runtime.IText) {
      object.objectCaching = false
      object.dirty = true
    }
    object.selectable = false
    object.evented = isEditableText
    object.hoverCursor = isEditableText ? 'text' : defaultCursor
  })
  if (tool === 'pen') {
    const brush = new runtime.PencilBrush(fabricCanvas)
    brush.color = penFormatting.value.color
    brush.width = penFormatting.value.strokeWidth
    fabricCanvas.freeDrawingBrush = brush
  }
  fabricCanvas.discardActiveObject()
  fabricCanvas.requestRenderAll()
}

function handleFabricMouseDown(options: { e: TPointerEvent; target?: FabricObject }) {
  const runtime = fabricRuntime
  if (
    !fabricCanvas ||
    !runtime ||
    activeTool.value === 'select' ||
    activeTool.value === 'pen'
  ) {
    return
  }
  const pointer = fabricCanvas.getScenePoint(options.e)
  shapeStart = { x: pointer.x, y: pointer.y }

  if (activeTool.value === 'text') {
    const target = options.target
    if (target instanceof runtime.IText) {
      editCommittedTextObject(target)
      return
    }
    startNativeTextEditor(options.e as PointerEvent)
    return
  }

  if (activeTool.value === 'serial') {
    addSerialMarker(pointer.x, pointer.y)
    return
  }

  if (activeTool.value === 'mosaic') {
    if (mosaicFormatting.value.mode === 'area') {
      startMosaicArea(pointer.x, pointer.y, runtime)
    } else {
      startMosaicStroke(pointer.x, pointer.y, runtime)
    }
    return
  }

  isDrawingShape.value = true
  activeShape = createShape(activeTool.value, pointer.x, pointer.y)
  if (activeShape) fabricCanvas.add(activeShape)
}

function editNativeTextAnnotation(annotation: NativeTextAnnotationState) {
  if (activeTool.value !== 'text') return
  if (nativeTextEditor.value) commitNativeTextEditor()
  const annotationIndex = nativeTextAnnotations.value.findIndex(
    (item) => item.id === annotation.id,
  )
  if (annotationIndex < 0) return
  nativeTextAnnotations.value.splice(annotationIndex, 1)
  nativeTextSourceAnnotation = annotation
  nativeTextSourceObject = undefined
  textFormatting.value = { ...annotation.format }
  nativeTextEditor.value = {
    x: annotation.x,
    y: annotation.y,
    width: annotation.width,
    height: annotation.height,
    scale: annotation.scale,
    rotation: annotation.rotation,
    text: annotation.text,
  }
  focusNativeTextInput()
}

function editCommittedTextObject(text: IText) {
  if (!fabricCanvas) return
  if (nativeTextEditor.value) commitNativeTextEditor()
  const contentPosition = text.getPointByOrigin('left', 'top')
  const width = Math.max(48, (text.width ?? 0) + NATIVE_TEXT_INSET_X * 2)
  const height = Math.max(38, (text.height ?? 0) + NATIVE_TEXT_INSET_Y * 2)
  const fillColor = typeof text.fill === 'string' ? text.fill : textFormatting.value.color
  const numericFontWeight = Number.parseInt(String(text.fontWeight), 10)
  textFormatting.value = {
    bold: text.fontWeight === 'bold' || numericFontWeight >= 600,
    italic: text.fontStyle === 'italic',
    outline: Boolean(text.stroke && text.strokeWidth),
    fontFamily: text.fontFamily || textFormatting.value.fontFamily,
    fontSize: text.fontSize || textFormatting.value.fontSize,
    color: fillColor,
  }
  nativeTextSourceObject = text
  nativeTextSourceAnnotation = undefined
  fabricCanvas.remove(text)
  const editor: NativeTextEditorState = {
    x: 0,
    y: 0,
    width,
    height,
    scale: text.scaleX || 1,
    rotation: text.angle || 0,
    text: text.text,
  }
  alignNativeTextContentPosition(editor, contentPosition.x, contentPosition.y)
  nativeTextEditor.value = editor
  fabricCanvas.discardActiveObject()
  fabricCanvas.requestRenderAll()
  resizeNativeTextInput(true)
  focusNativeTextInput()
}

function configureTextEditor(text: IText, runtime: FabricRuntime) {
  text.hasBorders = true
  text.hasControls = true
  text.evented = true
  text.borderColor = '#2f7df4'
  text.cornerColor = '#ffffff'
  text.cornerStrokeColor = '#2f7df4'
  text.cornerStyle = 'circle'
  text.cornerSize = 11
  text.transparentCorners = false
  text.padding = 5
  text.setControlsVisibility({ ml: false, mt: false, mr: false, mb: false })
  text.controls.close = new runtime.Control({
    x: 0.5,
    y: -0.5,
    offsetX: 18,
    offsetY: -18,
    sizeX: 18,
    sizeY: 18,
    cursorStyle: 'pointer',
    mouseUpHandler: (_eventData, transform) => {
      removeTextObject(transform.target as IText)
      return true
    },
    render: (context, left, top) => {
      context.save()
      context.translate(left, top)
      context.beginPath()
      context.arc(0, 0, 9, 0, Math.PI * 2)
      context.fillStyle = '#ef4444'
      context.fill()
      context.strokeStyle = '#ffffff'
      context.lineWidth = 1.5
      context.beginPath()
      context.moveTo(-3, -3)
      context.lineTo(3, 3)
      context.moveTo(3, -3)
      context.lineTo(-3, 3)
      context.stroke()
      context.restore()
    },
  })
  text.setCoords()
}

function enterTextEditing(text: IText) {
  text.enterEditing()
  if (text.text === TEXT_EDITOR_SENTINEL) {
    text.setSelectionStart(0)
    text.setSelectionEnd(0)
  }
  text.hiddenTextarea?.focus()
  text.setCoords()
}

function isTextEditorEmpty(text: IText) {
  return text.text.replaceAll(TEXT_EDITOR_SENTINEL, '').length === 0
}

function removeTextObject(text: IText) {
  text.exitEditing()
  if (activeTextEditor.value === text) activeTextEditor.value = undefined
  fabricCanvas?.remove(text)
  fabricCanvas?.discardActiveObject()
  fabricCanvas?.requestRenderAll()
  recordHistory()
}

function resolveTextOutlineColor(color: string) {
  const red = Number.parseInt(color.slice(1, 3), 16)
  const green = Number.parseInt(color.slice(3, 5), 16)
  const blue = Number.parseInt(color.slice(5, 7), 16)
  const luminance = red * 0.299 + green * 0.587 + blue * 0.114
  return luminance > 160 ? '#111827' : '#ffffff'
}

function applyTextFormatting(text: IText) {
  const format = textFormatting.value
  text.set({
    fill: format.color,
    fontFamily: format.fontFamily,
    fontSize: format.fontSize,
    fontWeight: format.bold ? '700' : '400',
    fontStyle: format.italic ? 'italic' : 'normal',
    stroke: format.outline ? resolveTextOutlineColor(format.color) : null,
    strokeWidth: format.outline ? Math.max(1, format.fontSize / 18) : 0,
    paintFirst: 'stroke',
    strokeLineJoin: 'round',
  })
  text.setCoords()
}

function updateTextFormatting(patch: Partial<ScreenshotTextFormatting>) {
  textFormatting.value = { ...textFormatting.value, ...patch }
  if (nativeTextEditor.value) {
    resizeNativeTextInput(true)
    return
  }
  const text = activeTextEditor.value
  if (!text) {
    const latestText = nativeTextAnnotations.value[nativeTextAnnotations.value.length - 1]
    if (!latestText) return
    latestText.format = { ...latestText.format, ...patch }
    recordHistory()
    return
  }
  applyTextFormatting(text)
  fabricCanvas?.setActiveObject(text)
  enterTextEditing(text)
  fabricCanvas?.requestRenderAll()
  if (text.text) recordHistory()
}

function createShape(tool: ScreenshotAnnotationTool, x: number, y: number) {
  const runtime = fabricRuntime
  if (!runtime) return undefined
  const isShape = tool === 'rectangle' || tool === 'circle'
  const strokeWidth = isShape
    ? shapeFormatting.value.strokeWidth
    : tool === 'line'
      ? lineFormatting.value.strokeWidth
      : preferences.value?.annotationStrokeWidth ?? 3
  const strokeColor = isShape
    ? shapeFormatting.value.color
    : tool === 'line'
      ? lineFormatting.value.color
      : defaultAnnotationColor.value
  const common = {
    stroke: strokeColor,
    strokeWidth,
    fill:
      isShape && shapeFormatting.value.filled
        ? shapeFormatting.value.color
        : 'transparent',
    selectable: false,
    evented: false,
  }
  let object: ScreenshotFabricObject | undefined
  if (tool === 'rectangle') {
    object = new runtime.Rect({
      ...common,
      left: x,
      top: y,
      width: 1,
      height: 1,
      fill: shapeFormatting.value.filled
        ? shapeFormatting.value.color
        : 'transparent',
    }) as ScreenshotFabricObject
  } else if (tool === 'circle') {
    object = new runtime.Ellipse({
      ...common,
      left: x,
      top: y,
      rx: 1,
      ry: 1,
    }) as ScreenshotFabricObject
  } else if (tool === 'arrow') {
    object = new runtime.Polygon(createArrowPoints(x, y, x, y, strokeWidth), {
      fill: defaultAnnotationColor.value,
      selectable: false,
      evented: false,
    }) as ScreenshotFabricObject
  } else if (tool === 'line') {
    object = new runtime.Line([x, y, x, y], common) as ScreenshotFabricObject
  }
  if (object) object.screenshotTool = tool
  return object
}

function createArrowPoints(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  strokeWidth: number,
) {
  const deltaX = endX - startX
  const deltaY = endY - startY
  const distance = Math.max(Math.hypot(deltaX, deltaY), 0.01)
  const directionX = deltaX === 0 && deltaY === 0 ? 1 : deltaX / distance
  const directionY = deltaX === 0 && deltaY === 0 ? 0 : deltaY / distance
  const perpendicularX = -directionY
  const perpendicularY = directionX
  const headLength = Math.min(clamp(strokeWidth * 6, 20, 32), distance * 0.45)
  const headHalfWidth = Math.min(clamp(strokeWidth * 3, 9, 16), distance * 0.25)
  const tailHalfWidth = Math.min(
    clamp(strokeWidth * 0.35, 0.75, 2.5),
    headHalfWidth * 0.2,
  )
  const shaftEndHalfWidth = Math.min(
    clamp(strokeWidth * 1.15, 3, 8),
    headHalfWidth * 0.55,
  )
  const headBaseX = endX - directionX * headLength
  const headBaseY = endY - directionY * headLength

  // 箭杆从起点向箭头端逐渐加粗，并与箭头组成同一个连续的封闭轮廓。
  return [
    {
      x: startX + perpendicularX * tailHalfWidth,
      y: startY + perpendicularY * tailHalfWidth,
    },
    {
      x: headBaseX + perpendicularX * shaftEndHalfWidth,
      y: headBaseY + perpendicularY * shaftEndHalfWidth,
    },
    {
      x: headBaseX + perpendicularX * headHalfWidth,
      y: headBaseY + perpendicularY * headHalfWidth,
    },
    { x: endX, y: endY },
    {
      x: headBaseX - perpendicularX * headHalfWidth,
      y: headBaseY - perpendicularY * headHalfWidth,
    },
    {
      x: headBaseX - perpendicularX * shaftEndHalfWidth,
      y: headBaseY - perpendicularY * shaftEndHalfWidth,
    },
    {
      x: startX - perpendicularX * tailHalfWidth,
      y: startY - perpendicularY * tailHalfWidth,
    },
  ]
}

function resolveShapeOrigin(width: number, height: number): {
  originX: 'left' | 'right'
  originY: 'top' | 'bottom'
} {
  return {
    // 以首次按下的位置作为固定锚点，反向拖动时仅切换图形延伸方向。
    originX: width < 0 ? 'right' : 'left',
    originY: height < 0 ? 'bottom' : 'top',
  }
}

function resolveLinearShapeEnd(endX: number, endY: number, shouldSnap: boolean) {
  if (!shouldSnap) return { x: endX, y: endY }
  const angle = Math.atan2(endY - shapeStart.y, endX - shapeStart.x)
  const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4)
  const distance = Math.hypot(endX - shapeStart.x, endY - shapeStart.y)
  return {
    x: shapeStart.x + Math.cos(snappedAngle) * distance,
    y: shapeStart.y + Math.sin(snappedAngle) * distance,
  }
}

function createMosaicSourceCanvas() {
  if (mosaicSourceCanvas) return mosaicSourceCanvas
  const value = selection.value
  const image = sourceImage.value
  if (!value || (!image && !longScreenshotCanvas.value)) return undefined
  const width = Math.max(1, Math.round(value.width))
  const height = Math.max(1, Math.round(value.height))
  const pixelSize = mosaicFormatting.value.strength * 3
  const sampleCanvas = document.createElement('canvas')
  sampleCanvas.width = Math.max(1, Math.ceil(width / pixelSize))
  sampleCanvas.height = Math.max(1, Math.ceil(height / pixelSize))
  const sampleContext = sampleCanvas.getContext('2d')
  if (!sampleContext) return undefined

  if (longScreenshotCanvas.value) {
    sampleContext.drawImage(
      longScreenshotCanvas.value,
      0,
      0,
      sampleCanvas.width,
      sampleCanvas.height,
    )
  } else if (image) {
    const scaleX = image.naturalWidth / window.innerWidth
    const scaleY = image.naturalHeight / window.innerHeight
    sampleContext.drawImage(
      image,
      value.x * scaleX,
      value.y * scaleY,
      value.width * scaleX,
      value.height * scaleY,
      0,
      0,
      sampleCanvas.width,
      sampleCanvas.height,
    )
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return undefined
  // 先缩小取样，再关闭平滑放大，生成与当前截图区域对齐的像素块。
  context.imageSmoothingEnabled = false
  context.drawImage(sampleCanvas, 0, 0, width, height)
  mosaicSourceCanvas = canvas
  return canvas
}

function startMosaicArea(x: number, y: number, runtime: FabricRuntime) {
  if (!fabricCanvas) return
  const source = createMosaicSourceCanvas()
  if (!source) return
  const left = clamp(x, 0, source.width - 1)
  const top = clamp(y, 0, source.height - 1)
  const object = new runtime.FabricImage(source, {
    left,
    top,
    width: 1,
    height: 1,
    cropX: left,
    cropY: top,
    originX: 'left',
    originY: 'top',
    selectable: false,
    evented: false,
    objectCaching: false,
  }) as FabricImage & ScreenshotFabricObject
  object.screenshotTool = 'mosaic'
  activeMosaicArea = {
    object,
    source,
    bounds: { x: left, y: top, width: 0, height: 0 },
  }
  isDrawingShape.value = true
  fabricCanvas.add(object)
  fabricCanvas.requestRenderAll()
}

function updateMosaicArea(x: number, y: number) {
  const area = activeMosaicArea
  if (!area || !fabricCanvas) return
  const endX = clamp(x, 0, area.source.width)
  const endY = clamp(y, 0, area.source.height)
  const bounds = normalizeRectangle(shapeStart.x, shapeStart.y, endX, endY)
  area.bounds = bounds
  area.object.set({
    left: bounds.x,
    top: bounds.y,
    width: Math.max(1, bounds.width),
    height: Math.max(1, bounds.height),
    cropX: bounds.x,
    cropY: bounds.y,
    dirty: true,
  })
  area.object.setCoords()
  fabricCanvas.requestRenderAll()
}

function finishMosaicArea() {
  const area = activeMosaicArea
  if (!area || !fabricCanvas) return
  activeMosaicArea = undefined
  isDrawingShape.value = false
  if (area.bounds.width < 2 || area.bounds.height < 2) {
    fabricCanvas.remove(area.object)
    fabricCanvas.requestRenderAll()
    return
  }
  const left = clamp(Math.floor(area.bounds.x), 0, area.source.width - 1)
  const top = clamp(Math.floor(area.bounds.y), 0, area.source.height - 1)
  const right = clamp(
    Math.ceil(area.bounds.x + area.bounds.width),
    left + 1,
    area.source.width,
  )
  const bottom = clamp(
    Math.ceil(area.bounds.y + area.bounds.height),
    top + 1,
    area.source.height,
  )
  const width = right - left
  const height = bottom - top
  const croppedCanvas = document.createElement('canvas')
  croppedCanvas.width = width
  croppedCanvas.height = height
  croppedCanvas.getContext('2d')?.drawImage(
    area.source,
    left,
    top,
    width,
    height,
    0,
    0,
    width,
    height,
  )
  // 区域模式只保存实际矩形内容，避免历史记录携带整张像素化截图。
  area.object.setElement(croppedCanvas, { width, height })
  area.object.set({
    left,
    top,
    width,
    height,
    cropX: 0,
    cropY: 0,
    dirty: true,
  })
  area.object.setCoords()
  recordHistory()
  fabricCanvas.requestRenderAll()
}

function expandMosaicBounds(
  stroke: ActiveMosaicStroke,
  point: { x: number; y: number },
) {
  const radius = stroke.brushSize / 2 + 1
  stroke.bounds.left = Math.min(stroke.bounds.left, point.x - radius)
  stroke.bounds.top = Math.min(stroke.bounds.top, point.y - radius)
  stroke.bounds.right = Math.max(stroke.bounds.right, point.x + radius)
  stroke.bounds.bottom = Math.max(stroke.bounds.bottom, point.y + radius)
}

function renderMosaicStrokePoint(
  stroke: ActiveMosaicStroke,
  x: number,
  y: number,
) {
  const context = stroke.context
  context.save()
  context.fillStyle = stroke.pattern
  context.beginPath()
  context.arc(x, y, stroke.brushSize / 2, 0, Math.PI * 2)
  context.fill()
  context.restore()
  expandMosaicBounds(stroke, { x, y })
}

function continueMosaicStroke(x: number, y: number) {
  const stroke = activeMosaicStroke
  if (!stroke || !fabricCanvas) return
  const context = stroke.context
  context.save()
  context.strokeStyle = stroke.pattern
  context.lineWidth = stroke.brushSize
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.beginPath()
  context.moveTo(stroke.lastPoint.x, stroke.lastPoint.y)
  context.lineTo(x, y)
  context.stroke()
  context.restore()
  expandMosaicBounds(stroke, stroke.lastPoint)
  expandMosaicBounds(stroke, { x, y })
  stroke.lastPoint = { x, y }
  stroke.object.dirty = true
  fabricCanvas.requestRenderAll()
}

function startMosaicStroke(x: number, y: number, runtime: FabricRuntime) {
  if (!fabricCanvas) return
  const source = createMosaicSourceCanvas()
  if (!source) return
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const context = canvas.getContext('2d')
  const pattern = context?.createPattern(source, 'no-repeat')
  if (!context || !pattern) return
  const object = new runtime.FabricImage(canvas, {
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    selectable: false,
    evented: false,
    objectCaching: false,
  }) as FabricImage & ScreenshotFabricObject
  object.screenshotTool = 'mosaic'
  const brushSize = mosaicFormatting.value.brushSize
  activeMosaicStroke = {
    object,
    canvas,
    context,
    pattern,
    brushSize,
    lastPoint: { x, y },
    bounds: {
      left: x - brushSize / 2,
      top: y - brushSize / 2,
      right: x + brushSize / 2,
      bottom: y + brushSize / 2,
    },
  }
  isDrawingShape.value = true
  renderMosaicStrokePoint(activeMosaicStroke, x, y)
  fabricCanvas.add(object)
  fabricCanvas.requestRenderAll()
}

function finishMosaicStroke() {
  const stroke = activeMosaicStroke
  if (!stroke || !fabricCanvas) return
  activeMosaicStroke = undefined
  isDrawingShape.value = false
  const left = clamp(Math.floor(stroke.bounds.left), 0, stroke.canvas.width - 1)
  const top = clamp(Math.floor(stroke.bounds.top), 0, stroke.canvas.height - 1)
  const right = clamp(
    Math.ceil(stroke.bounds.right),
    left + 1,
    stroke.canvas.width,
  )
  const bottom = clamp(
    Math.ceil(stroke.bounds.bottom),
    top + 1,
    stroke.canvas.height,
  )
  const width = right - left
  const height = bottom - top
  const croppedCanvas = document.createElement('canvas')
  croppedCanvas.width = width
  croppedCanvas.height = height
  croppedCanvas.getContext('2d')?.drawImage(
    stroke.canvas,
    left,
    top,
    width,
    height,
    0,
    0,
    width,
    height,
  )
  // 完成单次涂抹后裁掉透明区域，避免历史记录重复保存整张截图尺寸的画布。
  stroke.object.setElement(croppedCanvas, { width, height })
  stroke.object.set({ left, top, width, height, dirty: true })
  stroke.object.setCoords()
  recordHistory()
  fabricCanvas.requestRenderAll()
}

function handleFabricMouseMove(options: { e: TPointerEvent }) {
  const runtime = fabricRuntime
  if (!fabricCanvas || !runtime) return
  const pointer = fabricCanvas.getScenePoint(options.e)
  if (activeTool.value === 'mosaic' && activeMosaicArea) {
    updateMosaicArea(pointer.x, pointer.y)
    return
  }
  if (activeTool.value === 'mosaic' && activeMosaicStroke) {
    continueMosaicStroke(pointer.x, pointer.y)
    return
  }
  if (!activeShape || !isDrawingShape.value) return
  const event = options.e as MouseEvent
  let width = pointer.x - shapeStart.x
  let height = pointer.y - shapeStart.y
  if (
    event.shiftKey &&
    (activeTool.value === 'circle' || activeTool.value === 'rectangle')
  ) {
    const size = Math.max(Math.abs(width), Math.abs(height))
    width = Math.sign(width || 1) * size
    height = Math.sign(height || 1) * size
  }
  const linearEnd = resolveLinearShapeEnd(pointer.x, pointer.y, event.shiftKey)

  if (activeShape instanceof runtime.Rect) {
    activeShape.set({
      ...resolveShapeOrigin(width, height),
      left: shapeStart.x,
      top: shapeStart.y,
      width: Math.abs(width),
      height: Math.abs(height),
    })
  } else if (activeShape instanceof runtime.Ellipse) {
    activeShape.set({
      ...resolveShapeOrigin(width, height),
      left: shapeStart.x,
      top: shapeStart.y,
      rx: Math.abs(width) / 2,
      ry: Math.abs(height) / 2,
    })
  } else if (activeShape instanceof runtime.Polygon && activeTool.value === 'arrow') {
    activeShape.set({
      points: createArrowPoints(
        shapeStart.x,
        shapeStart.y,
        linearEnd.x,
        linearEnd.y,
        preferences.value?.annotationStrokeWidth ?? 3,
      ),
    })
    activeShape.setBoundingBox(true)
  } else if (activeShape instanceof runtime.Line) {
    activeShape.set({ x2: linearEnd.x, y2: linearEnd.y })
  }
  activeShape.setCoords()
  fabricCanvas.requestRenderAll()
}

function finishActiveShape() {
  if (!fabricCanvas || !activeShape || !isDrawingShape.value) return
  const completedShape = activeShape
  isDrawingShape.value = false
  activeShape = undefined
  completedShape.selectable = false
  completedShape.evented = false
  recordHistory()
  fabricCanvas.requestRenderAll()
}

function handleFabricMouseUp() {
  if (activeMosaicArea) {
    finishMosaicArea()
    return
  }
  if (activeMosaicStroke) {
    finishMosaicStroke()
    return
  }
  finishActiveShape()
}

function addSerialMarker(x: number, y: number) {
  const runtime = fabricRuntime
  if (!fabricCanvas || !runtime) return
  const value = serialNumber.value
  const circle = new runtime.Circle({
    radius: 15,
    originX: 'center',
    originY: 'center',
    fill: defaultAnnotationColor.value,
  })
  const text = new runtime.FabricText(String(value), {
    originX: 'center',
    originY: 'center',
    fill: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  })
  const group = new runtime.Group([circle, text], {
    left: x,
    top: y,
    originX: 'center',
    originY: 'center',
    selectable: false,
    evented: false,
  }) as ScreenshotFabricObject
  group.screenshotTool = 'serial'
  group.serialNumber = value
  fabricCanvas.add(group)
  serialNumber.value += 1
  recordHistory()
}

function resolveLatestFabricAnnotation(tool: ScreenshotAnnotationTool) {
  if (activeShape?.screenshotTool === tool) return activeShape
  const objects = fabricCanvas?.getObjects() ?? []
  for (let index = objects.length - 1; index >= 0; index -= 1) {
    const object = objects[index] as ScreenshotFabricObject
    if (object.screenshotTool === tool) return object
  }
  return undefined
}

function applyFabricAnnotationColor(
  object: ScreenshotFabricObject,
  runtime: FabricRuntime,
  color: string,
) {
  if (object instanceof runtime.Group) {
    object.getObjects().forEach((child) => {
      if (child instanceof runtime.FabricText) return
      child.set({
        stroke: color,
        fill: child.fill === 'transparent' ? 'transparent' : color,
      })
    })
    return
  }
  if (object instanceof runtime.FabricText || object instanceof runtime.Polygon) {
    object.set({ stroke: color, fill: color })
    return
  }
  if (object.screenshotTool === 'rectangle' || object.screenshotTool === 'circle') {
    object.set({
      stroke: color,
      fill: object.fill === 'transparent' ? 'transparent' : color,
    })
    return
  }
  object.set({ stroke: color })
}

function updateActiveToolColor(color: string) {
  if (activeTool.value === 'rectangle' || activeTool.value === 'circle') {
    updateShapeFormatting({ color })
    return
  }
  if (activeTool.value === 'line') {
    updateLineFormatting({ color })
    return
  }
  if (activeTool.value === 'pen') {
    updatePenFormatting({ color })
    return
  }
  if (activeTool.value === 'text') {
    updateTextFormatting({ color })
    return
  }
  defaultAnnotationColor.value = color
  const runtime = fabricRuntime
  const target = resolveLatestFabricAnnotation(activeTool.value)
  if (!target || !runtime) return
  applyFabricAnnotationColor(target, runtime, color)
  fabricCanvas?.requestRenderAll()
  if (!isDrawingShape.value) recordHistory()
}

function recordHistory() {
  if (!fabricCanvas || isRestoringHistory || isDrawingShape.value) return
  const snapshot = JSON.stringify({
    fabric: fabricCanvas.toObject(['screenshotTool', 'serialNumber']),
    textAnnotations: nativeTextAnnotations.value,
    nextTextAnnotationId: nextNativeTextAnnotationId,
  } satisfies ScreenshotHistorySnapshot)
  if (history.value[historyIndex.value] === snapshot) return
  history.value = history.value.slice(0, historyIndex.value + 1)
  history.value.push(snapshot)
  if (history.value.length > 40) history.value.shift()
  historyIndex.value = history.value.length - 1
}

async function restoreHistory(index: number) {
  if (!fabricCanvas || !history.value[index]) return
  isRestoringHistory = true
  try {
    const parsedSnapshot = JSON.parse(history.value[index]) as ScreenshotHistorySnapshot
    const isCombinedSnapshot =
      parsedSnapshot &&
      typeof parsedSnapshot === 'object' &&
      'fabric' in parsedSnapshot &&
      Array.isArray(parsedSnapshot.textAnnotations)
    const fabricSnapshot = (
      isCombinedSnapshot ? parsedSnapshot.fabric : parsedSnapshot
    ) as ReturnType<FabricCanvas['toJSON']>
    await fabricCanvas.loadFromJSON(fabricSnapshot)
    nativeTextAnnotations.value = isCombinedSnapshot
      ? parsedSnapshot.textAnnotations
      : []
    nextNativeTextAnnotationId = isCombinedSnapshot
      ? parsedSnapshot.nextTextAnnotationId
      : 1
    historyIndex.value = index
    configureFabricTool(activeTool.value)
    fabricCanvas.requestRenderAll()
  } catch {
    statusMessage.value = '无法恢复标注历史，请继续编辑或重新选择截图区域。'
  } finally {
    isRestoringHistory = false
  }
}

function undo() {
  if (historyIndex.value > 0) void restoreHistory(historyIndex.value - 1)
}

function redo() {
  if (historyIndex.value + 1 < history.value.length) {
    void restoreHistory(historyIndex.value + 1)
  }
}

function drawNativeTextAnnotations(
  context: CanvasRenderingContext2D,
  scaleX: number,
  scaleY: number,
) {
  nativeTextAnnotations.value.forEach((annotation) => {
    const format = annotation.format
    const centerX = annotation.x + annotation.width / 2
    const centerY = annotation.y + annotation.height / 2
    context.save()
    context.scale(scaleX, scaleY)
    context.translate(centerX, centerY)
    context.rotate((annotation.rotation * Math.PI) / 180)
    context.scale(annotation.scale, annotation.scale)
    context.font = [
      format.italic ? 'italic' : 'normal',
      format.bold ? '700' : '400',
      `${format.fontSize}px`,
      format.fontFamily,
    ].join(' ')
    context.textAlign = 'left'
    context.textBaseline = 'top'
    context.fillStyle = format.color
    context.lineJoin = 'round'
    if (format.outline) {
      context.strokeStyle = resolveTextOutlineColor(format.color)
      context.lineWidth = Math.max(1, format.fontSize / 18) * 2
    }
    const left = NATIVE_TEXT_INSET_X - annotation.width / 2
    const top = NATIVE_TEXT_INSET_Y - annotation.height / 2
    const lineHeight = format.fontSize * 1.25
    annotation.text.split('\n').forEach((line, lineIndex) => {
      const lineTop = top + lineIndex * lineHeight
      if (format.outline) context.strokeText(line, left, lineTop)
      context.fillText(line, left, lineTop)
    })
    context.restore()
  })
}

async function composeOutputCanvas() {
  const value = selection.value
  const image = sourceImage.value
  const view = session.value
  if (!value || !image || !view) throw new Error('截图区域尚未准备好。')
  const output = document.createElement('canvas')
  if (longScreenshotCanvas.value) {
    output.width = longScreenshotCanvas.value.width
    output.height = longScreenshotCanvas.value.height
    output.getContext('2d')?.drawImage(longScreenshotCanvas.value, 0, 0)
  } else {
    const scaleX = image.naturalWidth / window.innerWidth
    const scaleY = image.naturalHeight / window.innerHeight
    output.width = Math.max(1, Math.round(value.width * scaleX))
    output.height = Math.max(1, Math.round(value.height * scaleY))
    output.getContext('2d')?.drawImage(
      image,
      value.x * scaleX,
      value.y * scaleY,
      output.width,
      output.height,
      0,
      0,
      output.width,
      output.height,
    )
  }

  if (fabricCanvas && fabricCanvas.getObjects().length) {
    const annotationCanvas = fabricCanvas.toCanvasElement(1)
    output.getContext('2d')?.drawImage(
      annotationCanvas,
      0,
      0,
      annotationCanvas.width,
      annotationCanvas.height,
      0,
      0,
      output.width,
      output.height,
    )
  }
  const outputContext = output.getContext('2d')
  if (outputContext && nativeTextAnnotations.value.length) {
    drawNativeTextAnnotations(
      outputContext,
      output.width / Math.max(1, value.width),
      output.height / Math.max(1, value.height),
    )
  }
  return output
}

async function outputScreenshot(action: ScreenshotOutputAction) {
  if (!selection.value || isBusy.value) return
  if (nativeTextEditor.value) commitNativeTextEditor()
  isBusy.value = true
  statusMessage.value = action === 'save' ? '正在保存截图…' : '正在处理截图…'
  try {
    const output = await composeOutputCanvas()
    // 桌面贴图始终保留无损像素，避免保存格式为 JPEG 时出现二次压缩。
    const format = action === 'pin' ? 'png' : (preferences.value?.saveFormat ?? 'png')
    const blob = await new Promise<Blob>((resolve, reject) => {
      output.toBlob(
        (value) => (value ? resolve(value) : reject(new Error('截图编码失败。'))),
        format === 'jpeg' ? 'image/jpeg' : 'image/png',
        format === 'jpeg' ? (preferences.value?.jpegQuality ?? 90) / 100 : undefined,
      )
    })
    const result = await window.desktopWorkspace.screenshot.finish({
      sessionId,
      action,
      format,
      pixelRatio: window.devicePixelRatio || 1,
      isLongScreenshot: Boolean(longScreenshotCanvas.value),
      bytes: new Uint8Array(await blob.arrayBuffer()),
    })
    if (result.status !== 'success') {
      statusMessage.value = result.message
      isBusy.value = false
    }
  } catch {
    statusMessage.value = '截图处理失败，请重新选择后再试。'
    isBusy.value = false
  }
}

async function startLongCapture() {
  const value = selection.value
  const view = session.value
  if (!value || !view || isBusy.value) return
  if (fabricCanvas?.getObjects().length) {
    statusMessage.value = '长截图会重新生成画布，请先撤销或删除当前标注后再开始。'
    return
  }
  isBusy.value = true
  statusMessage.value = '正在采集长截图，请保持目标窗口内容稳定…'
  const frameDataUrls: string[] = []
  try {
    const beginResult = await window.desktopWorkspace.screenshot.beginLongCapture({
      sessionId,
      displayId: view.displayId,
      selection: value,
    })
    if (beginResult.status !== 'success') throw new Error(beginResult.message)

    const delay =
      preferences.value?.longCaptureSpeed === 'slow'
        ? 1_100
        : preferences.value?.longCaptureSpeed === 'fast'
          ? 480
          : 720
    for (let index = 0; index < 20; index += 1) {
      const frame = await window.desktopWorkspace.screenshot.captureLongFrame(sessionId)
      const previousFrame = frameDataUrls[frameDataUrls.length - 1]
      if (previousFrame === frame.dataUrl) break
      frameDataUrls.push(frame.dataUrl)
      const scrollResult = await window.desktopWorkspace.screenshot.scrollLongCapture(sessionId)
      if (
        scrollResult.status !== 'success' &&
        preferences.value?.longCaptureMode !== 'manual'
      ) {
        throw new Error(scrollResult.message)
      }
      await new Promise<void>((resolve) =>
        setTimeout(resolve, scrollResult.status === 'success' ? delay : 1_500),
      )
    }

    const stitched = await stitchLongScreenshotFrames(frameDataUrls)
    longScreenshotCanvas.value = stitched.canvas
    const availableWidth = window.innerWidth * 0.72
    const availableHeight = window.innerHeight * 0.68
    const previewScale = Math.min(
      availableWidth / stitched.canvas.width,
      availableHeight / stitched.canvas.height,
    )
    const previewWidth = Math.max(1, stitched.canvas.width * previewScale)
    const previewHeight = Math.max(1, stitched.canvas.height * previewScale)
    selection.value = {
      width: previewWidth,
      height: previewHeight,
      x: (window.innerWidth - previewWidth) / 2,
      y: Math.max(28, (window.innerHeight - previewHeight) / 2 - 28),
    }
    await window.desktopWorkspace.screenshot.restoreLongCapture(sessionId)
    disposeFabricCanvas()
    await nextTick()
    await initializeFabricCanvas()
    drawBackground()
    statusMessage.value = `长截图已拼接 ${stitched.usedFrameCount} 帧，可继续标注或输出。`
  } catch (error) {
    await window.desktopWorkspace.screenshot.restoreLongCapture(sessionId).catch(() => undefined)
    statusMessage.value = error instanceof Error ? error.message : '长截图失败，请稍后重试。'
  } finally {
    isBusy.value = false
  }
}

async function cancelScreenshot() {
  if (!sessionId) return
  await window.desktopWorkspace.screenshot.cancel(sessionId).catch(() => undefined)
}

function showTemporaryStatus(message: string) {
  if (statusClearTimer !== undefined) window.clearTimeout(statusClearTimer)
  statusMessage.value = message
  statusClearTimer = window.setTimeout(() => {
    if (!isBusy.value) statusMessage.value = ''
    statusClearTimer = undefined
  }, 1_600)
}

async function selectFullScreen() {
  if (isBusy.value || !sourceImage.value) return
  interaction.value = undefined
  hoveredRecognitionTarget.value = undefined
  longScreenshotCanvas.value = undefined
  disposeFabricCanvas()
  selectionResetTarget.value = session.value?.recognitionTargets.find(
    (target) => target.kind === 'screen',
  )
  selection.value = {
    x: 0,
    y: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  }
  await nextTick()
  await initializeFabricCanvas()
  drawBackground()
}

async function copyHoveredPixelColor() {
  if (pointerPosition.value.x < 0 || pointerPosition.value.y < 0) return
  const sampledPixel = sampleSourcePixel(
    pointerPosition.value.x,
    pointerPosition.value.y,
  )
  if (!sampledPixel || !sessionId) return
  try {
    await window.desktopWorkspace.screenshot.copyColor(sessionId, sampledPixel.color)
    showTemporaryStatus(`已复制颜色 ${sampledPixel.color}`)
  } catch {
    showTemporaryStatus('颜色复制失败，请重新移动光标后再试。')
  }
}

function moveWithKeyboard(event: KeyboardEvent) {
  if (!selection.value || event.ctrlKey || event.metaKey || event.altKey) return false
  const keyboardDirections: Partial<Record<string, { x: number; y: number }>> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
  }
  const direction = keyboardDirections[event.key]
  if (!direction) return false
  const multiplier = event.shiftKey ? 10 : 1
  event.preventDefault()

  const view = session.value
  if (!view) return true
  const screenStepX = (window.innerWidth / view.imageSize.width) * multiplier
  const screenStepY = (window.innerHeight / view.imageSize.height) * multiplier
  selection.value = {
    ...selection.value,
    x: clamp(
      selection.value.x + direction.x * screenStepX,
      0,
      window.innerWidth - selection.value.width,
    ),
    y: clamp(
      selection.value.y + direction.y * screenStepY,
      0,
      window.innerHeight - selection.value.height,
    ),
  }
  return true
}

function finishTextEditing(activeObject: IText) {
  const content = activeObject.text.replaceAll(TEXT_EDITOR_SENTINEL, '')
  const hasContent = content.length > 0
  activeObject.set({ text: content })
  activeObject.exitEditing()
  activeObject.set({
    selectable: false,
    evented: false,
    hasBorders: false,
    hasControls: false,
  })
  if (activeTextEditor.value === activeObject) activeTextEditor.value = undefined
  fabricCanvas?.discardActiveObject()
  if (!hasContent) fabricCanvas?.remove(activeObject)
  fabricCanvas?.requestRenderAll()
  if (hasContent) recordHistory()
}

function finishCurrentAnnotation() {
  if (nativeTextEditor.value) {
    commitNativeTextEditor()
    return true
  }
  if (activeTextEditor.value) {
    finishTextEditing(activeTextEditor.value)
    return true
  }
  const activeObject = fabricCanvas?.getActiveObject()
  const runtime = fabricRuntime
  if (runtime && activeObject instanceof runtime.IText && activeObject.isEditing) {
    finishTextEditing(activeObject)
    return true
  }
  if (activeMosaicArea) {
    // 右键结束区域马赛克时保留已经框选的矩形内容。
    finishMosaicArea()
    return true
  }
  if (activeMosaicStroke) {
    // 右键结束马赛克涂抹时保留已经覆盖的区域。
    finishMosaicStroke()
    return true
  }
  if (activeShape) {
    // 右键结束当前标注时保留图形，与正常松开鼠标完成标注保持一致。
    finishActiveShape()
    return true
  }
  if (activeObject) {
    fabricCanvas?.discardActiveObject()
    fabricCanvas?.requestRenderAll()
    return true
  }
  if (activeTool.value !== 'select') {
    // 只选择了标注工具不代表存在待结束的图形，右键仍需继续处理截图选区。
    selectTool('select')
  }
  return false
}

async function restoreCompleteRecognitionSelection(target: ScreenshotRecognitionTarget) {
  disposeFabricCanvas()
  longScreenshotCanvas.value = undefined
  hoveredRecognitionTarget.value = undefined
  selectionResetTarget.value = target
  selection.value = { ...target.bounds }
  await nextTick()
  await initializeFabricCanvas()
  drawBackground()
}

function handleContextMenu(event: MouseEvent) {
  if (isBusy.value) return
  event.preventDefault()
  if (interaction.value) {
    const wasCreating = interaction.value.type === 'create'
    interaction.value = undefined
    if (wasCreating) selection.value = undefined
    return
  }
  if (finishCurrentAnnotation()) return
  const value = selection.value
  if (value) {
    const resetTarget = selectionResetTarget.value
    const matchesResetTarget = resetTarget && isSameRectangle(value, resetTarget.bounds)
    const matchesRecognitionTarget = session.value?.recognitionTargets.some(
      (target) =>
        (target.kind === 'window' || target.kind === 'screen') &&
        isSameRectangle(value, target.bounds),
    )
    if (matchesResetTarget || matchesRecognitionTarget) {
      void cancelScreenshot()
      return
    }
    const completeTarget = resetTarget ?? resolveSelectionResetTarget()
    if (completeTarget) {
      void restoreCompleteRecognitionSelection(completeTarget)
      return
    }
  }
  void cancelScreenshot()
}

function handleKeyboard(event: KeyboardEvent) {
  if (nativeTextEditor.value) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeNativeTextEditor()
    } else if (
      event.key === 'Enter' &&
      (event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault()
      commitNativeTextEditor()
    }
    return
  }
  const activeObject = fabricCanvas?.getActiveObject()
  const runtime = fabricRuntime
  const editingText =
    runtime && activeObject instanceof runtime.IText && activeObject.isEditing
      ? activeObject
      : undefined
  const isEditingText = Boolean(editingText)
  if (event.key === 'Escape') {
    event.preventDefault()
    if (editingText) finishTextEditing(editingText)
    else void cancelScreenshot()
    return
  }
  if (
    event.key === 'Enter' &&
    isEditingText &&
    (event.ctrlKey || event.metaKey)
  ) {
    event.preventDefault()
    if (editingText) finishTextEditing(editingText)
    return
  }
  if (event.key === 'Enter' && !isEditingText) {
    event.preventDefault()
    void outputScreenshot('copy')
    return
  }
  if (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    event.key.toLowerCase() === 'a' &&
    !isEditingText
  ) {
    event.preventDefault()
    void selectFullScreen()
    return
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (
    event.key.toLowerCase() === 'c' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !isEditingText
  ) {
    event.preventDefault()
    void copyHoveredPixelColor()
    return
  }
  if (!isEditingText && moveWithKeyboard(event)) return
  if ((event.key === 'Delete' || event.key === 'Backspace') && activeObject && !isEditingText) {
    fabricCanvas?.remove(activeObject)
    fabricCanvas?.discardActiveObject()
    fabricCanvas?.requestRenderAll()
    recordHistory()
  }
}

async function initialize() {
  if (!sessionId) {
    statusMessage.value = '截图会话无效。'
    return
  }
  try {
    const view = await window.desktopWorkspace.screenshot.getSession(sessionId)
    session.value = view
    defaultAnnotationColor.value = view.preferences.annotationColor
    shapeFormatting.value = {
      ...shapeFormatting.value,
      strokeWidth: view.preferences.annotationStrokeWidth,
      color: view.preferences.annotationColor,
    }
    lineFormatting.value = {
      strokeWidth: view.preferences.annotationStrokeWidth,
      color: view.preferences.annotationColor,
    }
    penFormatting.value = {
      strokeWidth: view.preferences.annotationStrokeWidth,
      color: view.preferences.annotationColor,
    }
    textFormatting.value = {
      ...textFormatting.value,
      fontSize: view.preferences.annotationFontSize,
      color: view.preferences.annotationColor,
    }
    const initialTool = view.preferences.rememberLastTool
      ? view.preferences.lastAnnotationTool
      : 'select'
    activeTool.value = initialTool
    if (initialTool === 'rectangle' || initialTool === 'circle') {
      shapeFormatting.value = { ...shapeFormatting.value, tool: initialTool }
    }
    sourceImage.value = await loadScreenshotImage(view.imageDataUrl)
    drawBackground()
  } catch {
    statusMessage.value = '截图画面加载失败，请重新开始。'
  }
}

function handleViewportResize() {
  viewportSize.value = { width: window.innerWidth, height: window.innerHeight }
  drawBackground()
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyboard, true)
  window.addEventListener('resize', handleViewportResize)
  removeRecognitionTargetsListener =
    window.desktopWorkspace.screenshot.onRecognitionTargetsChanged((payload) => {
      const view = session.value
      if (
        !view ||
        payload.sessionId !== view.sessionId ||
        payload.displayId !== view.displayId
      ) {
        return
      }
      session.value = { ...view, recognitionTargets: payload.recognitionTargets }
      if (!selection.value && pointerPosition.value.x >= 0) {
        updateRecognitionTarget(pointerPosition.value.x, pointerPosition.value.y)
      }
    })
  void initialize()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyboard, true)
  window.removeEventListener('resize', handleViewportResize)
  removeRecognitionTargetsListener?.()
  toolbarResizeObserver?.disconnect()
  disposeFabricCanvas()
  longScreenshotCanvas.value = undefined
  sourceImage.value = undefined
  if (statusClearTimer !== undefined) window.clearTimeout(statusClearTimer)
})
</script>

<style scoped lang="scss">
.screenshot-overlay {
  position: fixed;
  z-index: 1;
  inset: 0;
  overflow: hidden;
  background: transparent;
  cursor: crosshair;
  user-select: none;
}

.screenshot-overlay.busy {
  cursor: wait;
}

.screenshot-overlay.moving {
  cursor: move;
}

.background-canvas {
  position: absolute;
  z-index: 0;
  inset: 0;
  pointer-events: none;
}

.recognition-frame {
  position: absolute;
  z-index: 2;
  box-sizing: border-box;
  /* 候选框使用明确的蓝色实线，视觉上与锁定后的可调整选区保持一致。 */
  border: 2px solid #2f7df4;
  background: transparent;
  pointer-events: none;
}

.selection-frame {
  position: absolute;
  z-index: 3;
  border: 1px solid #3d9bff;
  box-shadow:
    0 0 0 1px rgb(255 255 255 / 68%),
    0 0 0 2px rgb(18 92 184 / 26%);
  pointer-events: none;
}

.selection-size {
  position: absolute;
  bottom: calc(100% + 8px);
  left: -2px;
  padding: 5px 8px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 2px;
  color: #fff;
  background: rgb(24 24 24 / 90%);
  box-shadow: 0 4px 12px rgb(0 0 0 / 24%);
  font: 500 15px/1.1 Consolas, monospace;
  white-space: nowrap;
}

.selection-size.below {
  top: 8px;
  bottom: auto;
}

.selection-handle {
  position: absolute;
  z-index: 4;
  width: 12px;
  height: 12px;
  padding: 0;
  border: 2px solid #2f7df4;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 8px rgb(15 23 42 / 20%);
  pointer-events: auto;
}

.recognition-handle {
  pointer-events: none;
}

.handle-nw { top: -7px; left: -7px; cursor: nwse-resize; }
.handle-n { top: -7px; left: 50%; cursor: ns-resize; transform: translateX(-50%); }
.handle-ne { top: -7px; right: -7px; cursor: nesw-resize; }
.handle-e { top: 50%; right: -7px; cursor: ew-resize; transform: translateY(-50%); }
.handle-se { right: -7px; bottom: -7px; cursor: nwse-resize; }
.handle-s { bottom: -7px; left: 50%; cursor: ns-resize; transform: translateX(-50%); }
.handle-sw { bottom: -7px; left: -7px; cursor: nesw-resize; }
.handle-w { top: 50%; left: -7px; cursor: ew-resize; transform: translateY(-50%); }

.fabric-host {
  position: absolute;
  z-index: 2;
  overflow: hidden;
  cursor: crosshair;
}

.fabric-host.movable {
  cursor: move;
}

.fabric-host.text-editing,
.fabric-host.text-editing :deep(.upper-canvas) {
  cursor: text !important;
}

.native-text-annotation {
  position: absolute;
  z-index: 5;
  display: block;
  box-sizing: border-box;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  appearance: none;
  font: inherit;
  text-align: left;
  transform-origin: center center;
  pointer-events: none;
}

.native-text-annotation.editable {
  cursor: text;
  pointer-events: auto;
}

.native-text-annotation.editable:hover {
  outline: 1px dashed #2f7df4;
}

.native-text-annotation .native-text-annotation-input {
  border: 0;
  outline: 0;
  background: transparent;
  pointer-events: none;
}

.native-text-editor {
  position: absolute;
  z-index: 6;
  box-sizing: border-box;
  transform-origin: center center;
  pointer-events: auto;
}

.native-text-input {
  display: block;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
  padding: 3px 5px;
  border: 1px solid #2f7df4;
  outline: 0;
  background: transparent;
  line-height: 1.25;
  resize: none;
  white-space: pre;
}

.native-text-editor.moving,
.native-text-editor.moving .native-text-input {
  cursor: grabbing;
  user-select: none;
}

.native-text-drag-edge {
  position: absolute;
  z-index: 3;
  display: block;
  cursor: move;
  touch-action: none;
}

.native-text-drag-edge-top,
.native-text-drag-edge-bottom {
  right: 8px;
  left: 8px;
  height: 8px;
}

.native-text-drag-edge-top {
  top: -4px;
}

.native-text-drag-edge-bottom {
  bottom: -4px;
}

.native-text-drag-edge-right,
.native-text-drag-edge-left {
  top: 8px;
  bottom: 8px;
  width: 8px;
}

.native-text-drag-edge-right {
  right: -4px;
}

.native-text-drag-edge-left {
  left: -4px;
}

.native-text-control {
  position: absolute;
  z-index: 4;
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  padding: 0;
  border: 1px solid #2f7df4;
  border-radius: 50%;
  color: #2f7df4;
  background: #fff;
  cursor: pointer;
  font: 700 14px/1 sans-serif;
}

.close-control {
  top: -11px;
  right: -11px;
  border-color: #ef4444;
  color: #fff;
  background: #ef4444;
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}

.rotate-control {
  top: -30px;
  left: 50%;
  cursor: grab;
  transform: translateX(-50%);
}

.scale-control {
  width: 18px;
  height: 18px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}

.native-text-editor:hover .scale-control,
.native-text-editor:hover .close-control {
  opacity: 1;
  pointer-events: auto;
}

.scale-control::after {
  width: 6px;
  height: 6px;
  border-right: 2px solid currentcolor;
  border-bottom: 2px solid currentcolor;
  content: '';
}

.scale-control-nw {
  top: -10px;
  left: -10px;
  cursor: nwse-resize;
}

.scale-control-nw::after {
  transform: rotate(180deg);
}

.scale-control-sw {
  bottom: -10px;
  left: -10px;
  cursor: nesw-resize;
}

.scale-control-sw::after {
  transform: rotate(90deg);
}

.scale-control-se {
  right: -10px;
  bottom: -10px;
  cursor: nwse-resize;
}

.fabric-host :deep(.canvas-container) {
  width: 100% !important;
  height: 100% !important;
}

.magnifier {
  position: absolute;
  z-index: 11;
  width: 184px;
  height: 218px;
  overflow: hidden;
  background: transparent;
  box-shadow:
    0 0 0 1px rgb(255 255 255 / 88%),
    0 8px 22px rgb(0 0 0 / 38%);
  pointer-events: none;
}

.magnifier-preview {
  display: block;
  width: 184px;
  height: 126px;
}

.magnifier-info {
  display: flex;
  height: 92px;
  box-sizing: border-box;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgb(15 15 15 / 55%);
  backdrop-filter: blur(4px);
  font: 400 14px/1.3 Consolas, 'Courier New', monospace;
  text-rendering: geometricPrecision;
}

.magnifier-rgb-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.magnifier-color-swatch {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 1px solid rgb(255 255 255 / 80%);
}

.toolbar-positioner {
  position: absolute;
  z-index: 10;
  overflow: visible;
  padding: 2px;
}

.toolbar-positioner.panel-below :deep(.color-panel) {
  top: calc(100% + 14px);
  bottom: auto;
}

// 公共颜色弹层向下展开时，避开当前工具的第二行配置栏。
.toolbar-positioner.panel-below.has-config-toolbar :deep(.color-panel) {
  top: calc(100% + 48px);
}

.status-message {
  position: absolute;
  z-index: 12;
  top: 20px;
  left: 50%;
  display: flex;
  max-width: min(620px, calc(100vw - 32px));
  align-items: center;
  gap: 9px;
  padding: 10px 16px;
  border: 1px solid rgb(255 255 255 / 52%);
  border-radius: 999px;
  color: #fff;
  background: rgb(15 23 42 / 78%);
  box-shadow: 0 10px 32px rgb(15 23 42 / 28%);
  backdrop-filter: blur(14px);
  font-size: 13px;
  transform: translateX(-50%);
}

.status-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgb(255 255 255 / 35%);
  border-top-color: #fff;
  border-radius: 50%;
  animation: screenshot-spin 0.8s linear infinite;
}

@keyframes screenshot-spin {
  to { transform: rotate(360deg); }
}
</style>
