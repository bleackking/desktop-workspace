/**
 * 可持久化主题方案的共享契约。
 * 渲染进程与主进程都只消费受控字段，不接受任意 CSS 或外部资源。
 */
export type ThemeAppearanceMode = 'system' | 'light' | 'dark'
export type ThemeDensity = 'comfortable' | 'compact'
export type ThemeShadowLevel = 'none' | 'soft' | 'strong'

export const THEME_SCHEMA_VERSION = 1 as const
export const THEME_EXPORT_FORMAT = 'desktop-workspace-theme' as const
export const THEME_EXPORT_SCHEMA_VERSION = 1 as const
export const MAX_THEME_EXPORT_FILE_BYTES = 256 * 1024
export const DEFAULT_THEME_SCHEME_ID = 'desktop-workspace-default'
export const MAX_CUSTOM_THEME_SCHEMES = 20
export const MAX_THEME_NAME_LENGTH = 32
export const MIN_THEME_FONT_SIZE = 13
export const MAX_THEME_FONT_SIZE = 17
export const MIN_THEME_BORDER_RADIUS = 0
export const MAX_THEME_BORDER_RADIUS = 16

export interface ThemeColors {
  primary: string
  success: string
  warning: string
  warningSurface: string
  warningBorder: string
  error: string
  info: string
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

export interface ThemeVariant {
  colors: ThemeColors
  shape: {
    borderRadius: number
    fontSize: number
    density: ThemeDensity
  }
  effects: {
    shadow: ThemeShadowLevel
    motion: boolean
  }
}

export interface ThemeScheme {
  schemaVersion: typeof THEME_SCHEMA_VERSION
  id: string
  name: string
  isBuiltIn: boolean
  light: ThemeVariant
  dark: ThemeVariant
}

export interface ThemePreferences {
  appearanceMode: ThemeAppearanceMode
  activeSchemeId: string
  customSchemes: ThemeScheme[]
}

export interface ThemeExportFile {
  format: typeof THEME_EXPORT_FORMAT
  schemaVersion: typeof THEME_EXPORT_SCHEMA_VERSION
  scheme: ThemeScheme
}

export interface ThemeImportPreview extends ThemeExportFile {
  coverage: readonly string[]
}

export type ThemeFileErrorCode =
  | 'INVALID_THEME_FILE'
  | 'UNSUPPORTED_THEME_VERSION'
  | 'THEME_FILE_TOO_LARGE'
  | 'THEME_FILE_READ_FAILED'
  | 'THEME_FILE_WRITE_FAILED'

export type ThemeFileOperationResult<T = undefined> =
  | { status: 'success'; message: string; data: T }
  | { status: 'cancelled'; message: string }
  | { status: 'error'; code: ThemeFileErrorCode; message: string }
const LIGHT_VARIANT: ThemeVariant = {
  colors: {
    primary: '#3574f6',
    success: '#35a16b',
    warning: '#b87800',
    warningSurface: '#fffaf0',
    warningBorder: '#fee1a4',
    error: '#e25a5a',
    info: '#3978f6',
    onAccent: '#ffffff',
    canvas: '#f7f9fd',
    surface: '#ffffff',
    surfaceMuted: '#f8fafc',
    surfaceElevated: '#ffffff',
    surfaceDisabled: '#f3f5f8',
    text: '#17233a',
    textSecondary: '#6f7b8e',
    textTertiary: '#8a96a7',
    textDisabled: '#9aa5b4',
    border: '#e1e7f0',
    borderSecondary: '#edf0f4',
    hover: '#eef4ff',
    selected: '#f3f7ff',
    focus: '#3574f6',
    overlay: '#060c1694',
    highlight: '#ffe59a',
    favorite: '#e8a008',
    translucentChrome: '#ffffff14',
    translucentPanel: '#f8f8fa33',
    translucentSurface: '#ffffff6b',
    glassBorder: '#16161612',
    glassHighlight: '#ffffff57',
  },
  shape: {
    borderRadius: 8,
    fontSize: 14,
    density: 'comfortable',
  },
  effects: {
    shadow: 'soft',
    motion: true,
  },
}

const DARK_VARIANT: ThemeVariant = {
  colors: {
    primary: '#339cff',
    success: '#5cc58a',
    warning: '#f3b845',
    warningSurface: '#342b18',
    warningBorder: '#6d5523',
    error: '#ff7a7a',
    info: '#6c97ff',
    onAccent: '#ffffff',
    canvas: '#151515',
    surface: '#181818',
    surfaceMuted: '#1e1e1e',
    surfaceElevated: '#222222',
    surfaceDisabled: '#242424',
    text: '#f2f2f2',
    textSecondary: '#a1a1a1',
    textTertiary: '#858585',
    textDisabled: '#686868',
    border: '#303030',
    borderSecondary: '#292929',
    hover: '#292929',
    selected: '#333333',
    focus: '#6c97ff',
    overlay: '#000000ad',
    highlight: '#6d5523',
    favorite: '#f3b845',
    translucentChrome: '#0c0c0c1f',
    translucentPanel: '#1414143d',
    translucentSurface: '#ffffff12',
    glassBorder: '#ffffff14',
    glassHighlight: '#ffffff0f',
  },
  shape: {
    borderRadius: 8,
    fontSize: 14,
    density: 'comfortable',
  },
  effects: {
    shadow: 'soft',
    motion: true,
  },
}

export const DEFAULT_THEME_SCHEME: ThemeScheme = {
  schemaVersion: THEME_SCHEMA_VERSION,
  id: DEFAULT_THEME_SCHEME_ID,
  name: '桌面工作台',
  isBuiltIn: true,
  light: LIGHT_VARIANT,
  dark: DARK_VARIANT,
}

const MIDNIGHT_BLUE_LIGHT_VARIANT: ThemeVariant = {
  colors: {
    ...LIGHT_VARIANT.colors,
    primary: '#2563eb',
    hover: '#edf3ff',
    selected: '#e6efff',
    focus: '#2563eb',
    translucentChrome: '#eff6ff24',
    translucentPanel: '#eaf2ff3d',
    translucentSurface: '#ffffff73',
  },
  shape: { ...LIGHT_VARIANT.shape },
  effects: { ...LIGHT_VARIANT.effects },
}

const MIDNIGHT_BLUE_DARK_VARIANT: ThemeVariant = {
  colors: {
    primary: '#60a5fa',
    success: '#5cc58a',
    warning: '#f3b845',
    warningSurface: '#342b18',
    warningBorder: '#6d5523',
    error: '#ff7a7a',
    info: '#7bb4ff',
    onAccent: '#0f172a',
    canvas: '#0f172a',
    surface: '#172033',
    surfaceMuted: '#141f32',
    surfaceElevated: '#1e293b',
    surfaceDisabled: '#263449',
    text: '#e2e8f0',
    textSecondary: '#94a3b8',
    textTertiary: '#7f8da3',
    textDisabled: '#64748b',
    border: '#334155',
    borderSecondary: '#27364a',
    hover: '#243247',
    selected: '#2b3c55',
    focus: '#60a5fa',
    overlay: '#020617ad',
    highlight: '#5b481e',
    favorite: '#fbbf24',
    translucentChrome: '#0f172a24',
    translucentPanel: '#17203352',
    translucentSurface: '#ffffff12',
    glassBorder: '#ffffff17',
    glassHighlight: '#ffffff12',
  },
  shape: { ...DARK_VARIANT.shape },
  effects: { ...DARK_VARIANT.effects },
}

export const MIDNIGHT_BLUE_THEME_SCHEME: ThemeScheme = {
  schemaVersion: THEME_SCHEMA_VERSION,
  id: 'midnight-blue',
  name: '暗夜蓝',
  isBuiltIn: true,
  light: MIDNIGHT_BLUE_LIGHT_VARIANT,
  dark: MIDNIGHT_BLUE_DARK_VARIANT,
}

export const BUILT_IN_THEME_SCHEMES: readonly ThemeScheme[] = [
  DEFAULT_THEME_SCHEME,
  MIDNIGHT_BLUE_THEME_SCHEME,
]

/** 为旧设置或首次启动创建独立主题偏好对象。 */
export function createDefaultThemePreferences(
  appearanceMode: ThemeAppearanceMode = 'system',
): ThemePreferences {
  return {
    appearanceMode,
    activeSchemeId: DEFAULT_THEME_SCHEME_ID,
    customSchemes: [],
  }
}

/** 按当前选择解析主题方案，无效引用始终回退到内置默认主题。 */
export function resolveThemeScheme(preferences: ThemePreferences): ThemeScheme {
  return (
    BUILT_IN_THEME_SCHEMES.find((scheme) => scheme.id === preferences.activeSchemeId) ??
    preferences.customSchemes.find((scheme) => scheme.id === preferences.activeSchemeId) ??
    DEFAULT_THEME_SCHEME
  )
}
