/**
 * 桌面便签窗口的共享状态。
 * 窗口几何信息由主进程维护，渲染进程只能修改允许开放的外观设置。
 */
export type StickyWindowTheme = 'yellow' | 'blue' | 'green' | 'pink' | 'white'

export interface StickyWindowState {
  id: string
  itemId: string
  x: number | null
  y: number | null
  width: number
  height: number
  displayId: string | null
  alwaysOnTop: boolean
  opacity: number
  theme: StickyWindowTheme
  isMinimal: boolean
  isOpen: boolean
  updatedAt: string
}

export interface UpdateStickyWindowInput {
  alwaysOnTop?: boolean
  opacity?: number
  theme?: StickyWindowTheme
  isMinimal?: boolean
}
