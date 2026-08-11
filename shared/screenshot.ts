/** 截图功能在主进程、预加载和渲染进程之间共享的受限模型。 */

export type ScreenshotSaveFormat = 'png' | 'jpeg'
export type ScreenshotLongCaptureMode = 'automatic-first' | 'manual'
export type ScreenshotLongCaptureSpeed = 'slow' | 'standard' | 'fast'
export type ScreenshotOutputAction = 'copy' | 'save' | 'pin'
export type ScreenshotRecognitionTargetKind = 'screen' | 'window' | 'taskbar'
export type PinnedScreenshotZoomDirection = 'in' | 'out'
export type PinnedScreenshotRotation = 0 | 90 | 180 | 270
export type PinnedScreenshotTransformAction =
  | 'rotate-clockwise'
  | 'rotate-counterclockwise'
  | 'flip-horizontal'
  | 'flip-vertical'
  | 'reset'

/** 贴图窗口拖动阶段，由主进程读取系统鼠标坐标。 */
export type PinnedScreenshotMovePhase = 'start' | 'update' | 'end'

export type ScreenshotAnnotationTool =
  | 'select'
  | 'rectangle'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'pen'
  | 'text'
  | 'mosaic'
  | 'serial'

export interface ScreenshotPreferences {
  shortcutEnabled: boolean
  shortcut: string
  autoCopy: boolean
  playSound: boolean
  showSelectionSize: boolean
  magnifierEnabled: boolean
  saveFormat: ScreenshotSaveFormat
  jpegQuality: number
  annotationColor: string
  annotationStrokeWidth: number
  annotationFontSize: number
  rememberLastTool: boolean
  lastAnnotationTool: ScreenshotAnnotationTool
  longCaptureMode: ScreenshotLongCaptureMode
  longCaptureSpeed: ScreenshotLongCaptureSpeed
  hidePinToolbar: boolean
  pinOpacity: number
}

export function createDefaultScreenshotPreferences(shortcut: string): ScreenshotPreferences {
  return {
    shortcutEnabled: true,
    shortcut,
    autoCopy: true,
    playSound: true,
    showSelectionSize: true,
    magnifierEnabled: true,
    saveFormat: 'png',
    jpegQuality: 90,
    annotationColor: '#ef4444',
    annotationStrokeWidth: 3,
    annotationFontSize: 24,
    rememberLastTool: false,
    lastAnnotationTool: 'select',
    longCaptureMode: 'automatic-first',
    longCaptureSpeed: 'standard',
    hidePinToolbar: false,
    pinOpacity: 1,
  }
}

export interface ScreenshotRectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface ScreenshotImageSize {
  width: number
  height: number
}

export interface ScreenshotRecognitionTarget {
  id: string
  kind: ScreenshotRecognitionTargetKind
  bounds: ScreenshotRectangle
}

export interface ScreenshotSessionView {
  sessionId: string
  displayId: string
  displayBounds: ScreenshotRectangle
  /** 相对于当前截图遮罩的显示器工作区，不包含任务栏或系统停靠区域。 */
  displayWorkArea: ScreenshotRectangle
  imageDataUrl: string
  imageSize: ScreenshotImageSize
  recognitionTargets: ScreenshotRecognitionTarget[]
  preferences: ScreenshotPreferences
}

export interface ScreenshotRecognitionTargetsChangedPayload {
  sessionId: string
  displayId: string
  recognitionTargets: ScreenshotRecognitionTarget[]
}

export type ScreenshotStartResult =
  | { status: 'success'; sessionId: string }
  | { status: 'busy'; message: string }
  | { status: 'permission-denied'; message: string }
  | { status: 'error'; message: string }

export interface ScreenshotOutputInput {
  sessionId: string
  action: ScreenshotOutputAction
  format: ScreenshotSaveFormat
  pixelRatio: number
  isLongScreenshot: boolean
  bytes: Uint8Array
}

export type ScreenshotOutputResult =
  | { status: 'success'; message: string; pinId?: string }
  | { status: 'cancelled'; message: string }
  | { status: 'error'; message: string }

export interface LongScreenshotInput {
  sessionId: string
  displayId: string
  selection: ScreenshotRectangle
}

export interface LongScreenshotFrame {
  dataUrl: string
  size: ScreenshotImageSize
}

export type LongScreenshotStepResult =
  | { status: 'success'; message?: string }
  | { status: 'unsupported'; message: string }
  | { status: 'error'; message: string }

export interface PinnedScreenshotView {
  pinId: string
  imageDataUrl: string
  scale: number
  baseRenderScale: number
  renderSize: ScreenshotImageSize
  opacity: number
  hideToolbar: boolean
  rotation: PinnedScreenshotRotation
  flipHorizontal: boolean
  flipVertical: boolean
  clickThrough: boolean
}
