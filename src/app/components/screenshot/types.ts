/** 截图标注工具沿用跨进程设置中的受限枚举。 */
export type { ScreenshotAnnotationTool } from '@shared/screenshot'

/** 当前文字标注编辑器使用的即时格式。 */
export interface ScreenshotTextFormatting {
  bold: boolean
  italic: boolean
  outline: boolean
  fontFamily: string
  fontSize: number
  color: string
}
