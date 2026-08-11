/** 截图标注工具沿用跨进程设置中的受限枚举。 */
export type { ScreenshotAnnotationTool } from '@shared/screenshot'

/** 截图形状工具的两种绘制类型，共用同一个工具栏入口。 */
export type ScreenshotShapeTool = 'rectangle' | 'circle'

/** 形状标注独立维护的即时样式。 */
export interface ScreenshotShapeFormatting {
  tool: ScreenshotShapeTool
  filled: boolean
  strokeWidth: number
  color: string
}

/** 直线与画笔使用相同结构，但分别维护各自的即时样式。 */
export interface ScreenshotStrokeFormatting {
  strokeWidth: number
  color: string
}

/** 马赛克标注独立维护区域/涂抹模式、涂抹宽度和像素颗粒强度。 */
export type ScreenshotMosaicMode = 'area' | 'brush'

export interface ScreenshotMosaicFormatting {
  mode: ScreenshotMosaicMode
  brushSize: number
  strength: number
}

/** 当前文字标注编辑器使用的即时格式。 */
export interface ScreenshotTextFormatting {
  bold: boolean
  italic: boolean
  outline: boolean
  fontFamily: string
  fontSize: number
  color: string
}
