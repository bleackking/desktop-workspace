/**
 * 轻量主题偏好的共享契约。
 * 仅允许调整字体、文字与强调色，背景图数据由主进程单独保存，避免进入设置快照。
 */
export type ThemeAppearanceMode = 'system' | 'light' | 'dark'
export type ThemeStyle = 'ink' | 'comic'
export type ThemeBackgroundMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'

export const DEFAULT_THEME_FONT_SIZE = 14
export const MIN_THEME_FONT_SIZE = 12
export const MAX_THEME_FONT_SIZE = 20
export const MAX_THEME_BACKGROUND_BYTES = 10 * 1024 * 1024

export interface ThemeBackground {
  fileName: string
  mime: ThemeBackgroundMime
  updatedAt: number
}

export interface ThemePreferences {
  appearanceMode: ThemeAppearanceMode
  style: ThemeStyle
  fontSize: number
  textColor: string | null
  accentColor: string | null
  background: ThemeBackground | null
}

export interface ThemeBackgroundData {
  dataUrl: string
  updatedAt: number
}

export type ThemeBackgroundOperationResult =
  | { status: 'success'; message: string; data: ThemeBackground | null }
  | { status: 'cancelled'; message: string }
  | { status: 'error'; message: string }

export interface ThemeBaseColors {
  primary: string
  primaryStrong: string
  onAccent: string
  canvas: string
  surface: string
  surfaceMuted: string
  surfaceElevated: string
  surfaceDisabled: string
  text: string
  textSecondary: string
  textTertiary: string
  textDisabled: string
  border: string
  borderSecondary: string
  hover: string
  selected: string
  focus: string
  overlay: string
  highlight: string
  favorite: string
  translucentChrome: string
  translucentPanel: string
  translucentSurface: string
  glassBorder: string
  glassHighlight: string
}

const LIGHT_BASE_COLORS: ThemeBaseColors = {
  primary: '#3574f6', primaryStrong: '#2768ef', onAccent: '#ffffff',
  canvas: '#f7f9fd', surface: '#ffffff', surfaceMuted: '#f8fafc',
  surfaceElevated: '#ffffff', surfaceDisabled: '#f3f5f8', text: '#17233a',
  textSecondary: '#6f7b8e', textTertiary: '#8a96a7', textDisabled: '#9aa5b4',
  border: '#e1e7f0', borderSecondary: '#edf0f4', hover: '#eef4ff',
  selected: '#f3f7ff', focus: '#3574f6', overlay: '#060c1694',
  highlight: '#ffe59a', favorite: '#e8a008', translucentChrome: '#ffffff14',
  translucentPanel: '#f8f8fa33', translucentSurface: '#ffffff6b',
  glassBorder: '#16161612', glassHighlight: '#ffffff57',
}

const DARK_BASE_COLORS: ThemeBaseColors = {
  primary: '#339cff', primaryStrong: '#6c97ff', onAccent: '#ffffff',
  canvas: '#151515', surface: '#181818', surfaceMuted: '#1e1e1e',
  surfaceElevated: '#222222', surfaceDisabled: '#242424', text: '#f2f2f2',
  textSecondary: '#a1a1a1', textTertiary: '#858585', textDisabled: '#686868',
  border: '#303030', borderSecondary: '#292929', hover: '#292929',
  selected: '#333333', focus: '#6c97ff', overlay: '#000000ad',
  highlight: '#6d5523', favorite: '#f3b845', translucentChrome: '#0c0c0c1f',
  translucentPanel: '#1414143d', translucentSurface: '#ffffff12',
  glassBorder: '#ffffff14', glassHighlight: '#ffffff0f',
}

/** 为首次启动和旧版设置迁移创建稳定的主题偏好。 */
export function createDefaultThemePreferences(
  appearanceMode: ThemeAppearanceMode = 'system',
): ThemePreferences {
  return {
    appearanceMode,
    style: 'ink',
    fontSize: DEFAULT_THEME_FONT_SIZE,
    textColor: null,
    accentColor: null,
    background: null,
  }
}

/** 根据当前明暗模式提供应用不允许自定义的基础语义颜色。 */
export function resolveThemeBaseColors(isDark: boolean): ThemeBaseColors {
  return isDark ? DARK_BASE_COLORS : LIGHT_BASE_COLORS
}