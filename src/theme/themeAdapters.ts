/**
 * 轻量主题适配器。
 * 基础明暗色板保持稳定，只从用户偏好派生字号、文字色和强调色。
 */
import { theme as antdTheme, type ConfigProviderProps } from 'antdv-next'
import {
  resolveThemeBaseColors,
  type ThemePreferences,
} from '@shared/theme'

export type ThemeCssVariables = Record<`--dw-${string}`, string>

function mixHex(foreground: string, background: string, weight: number) {
  const source = foreground.slice(1)
  const target = background.slice(1)
  const channels = [0, 2, 4].map((offset) => {
    const from = Number.parseInt(source.slice(offset, offset + 2), 16)
    const to = Number.parseInt(target.slice(offset, offset + 2), 16)
    return Math.round(from * weight + to * (1 - weight)).toString(16).padStart(2, '0')
  })
  return `#${channels.join('')}`
}

function resolveOnAccent(color: string) {
  const channels = [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16) / 255)
  const luminance = channels
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0)
  return luminance > 0.42 ? '#1a1a1a' : '#ffffff'
}

function resolveThemeColors(
  preferences: ThemePreferences,
  isDark: boolean,
  hasBackground = false,
) {
  const base = resolveThemeBaseColors(isDark)
  const usesLightBackground = !isDark && hasBackground
  const text = preferences.textColor ?? (usesLightBackground ? '#101c30' : base.text)
  const accent = preferences.accentColor ?? base.primary
  const background = isDark ? '#1a1a1a' : '#fafafa'
  return {
    ...base,
    primary: accent,
    primaryStrong: mixHex(isDark ? '#ffffff' : '#000000', accent, 0.18),
    onAccent: resolveOnAccent(accent),
    text,
    textSecondary: preferences.textColor
      ? mixHex(
          text,
          usesLightBackground ? '#526176' : background,
          usesLightBackground ? 0.64 : 0.68,
        )
      : usesLightBackground ? '#203149' : base.textSecondary,
    textTertiary: preferences.textColor
      ? mixHex(text, usesLightBackground ? '#65748a' : background, 0.5)
      : usesLightBackground ? '#394b63' : base.textTertiary,
    textDisabled: preferences.textColor
      ? mixHex(
          text,
          usesLightBackground ? '#748298' : background,
          usesLightBackground ? 0.36 : 0.32,
        )
      : usesLightBackground ? '#53647a' : base.textDisabled,
    focus: accent,
  }
}

/** 将轻量主题偏好转换为应用语义 CSS 变量。 */
export function createThemeCssVariables(
  preferences: ThemePreferences,
  isDark: boolean,
  hasBackground = false,
): ThemeCssVariables {
  const colors = resolveThemeColors(preferences, isDark, hasBackground)
  const accentSoft = `${colors.primary}${isDark ? '24' : '1a'}`
  return {
    '--dw-color-primary': colors.primary,
    '--dw-color-primary-strong': colors.primaryStrong,
    '--dw-color-primary-soft': accentSoft,
    '--dw-color-on-accent': colors.onAccent,
    '--dw-color-success': isDark ? '#5cc58a' : '#35a16b',
    '--dw-color-success-soft': isDark ? '#5cc58a24' : '#35a16b1a',
    '--dw-color-warning': isDark ? '#f3b845' : '#b87800',
    '--dw-color-warning-soft': isDark ? '#342b18' : '#fffaf0',
    '--dw-color-warning-border': isDark ? '#6d5523' : '#fee1a4',
    '--dw-color-error': isDark ? '#ff7a7a' : '#e25a5a',
    '--dw-color-error-soft': isDark ? '#ff7a7a24' : '#e25a5a1a',
    '--dw-color-info': isDark ? '#6c97ff' : '#3978f6',
    '--dw-color-info-soft': isDark ? '#6c97ff24' : '#3978f61a',
    '--dw-color-canvas': colors.canvas,
    '--dw-color-surface': colors.surface,
    '--dw-color-surface-muted': colors.surfaceMuted,
    '--dw-color-surface-elevated': colors.surfaceElevated,
    '--dw-color-surface-disabled': colors.surfaceDisabled,
    '--dw-color-text': colors.text,
    '--dw-color-text-secondary': colors.textSecondary,
    '--dw-color-text-tertiary': colors.textTertiary,
    '--dw-color-text-disabled': colors.textDisabled,
    '--dw-color-border': colors.border,
    '--dw-color-border-secondary': colors.borderSecondary,
    '--dw-color-hover': colors.hover,
    '--dw-color-selected': colors.selected,
    '--dw-color-focus': colors.focus,
    '--dw-color-overlay': colors.overlay,
    '--dw-color-highlight': colors.highlight,
    '--dw-color-favorite': colors.favorite,
    '--dw-color-translucent-chrome': colors.translucentChrome,
    '--dw-color-translucent-panel': colors.translucentPanel,
    '--dw-color-translucent-surface': colors.translucentSurface,
    '--dw-color-glass-border': colors.glassBorder,
    '--dw-color-glass-highlight': colors.glassHighlight,
    '--dw-radius': preferences.style === 'comic' ? '14px' : '8px',
    '--dw-font-size': `${preferences.fontSize}px`,
    '--dw-shadow': preferences.style === 'comic' ? '3px 3px 0 rgb(23 35 58 / 18%)' : isDark ? '0 10px 28px rgb(0 0 0 / 32%)' : '0 8px 22px rgb(22 48 92 / 8%)',
    '--dw-shadow-soft': preferences.style === 'comic' ? '2px 2px 0 rgb(23 35 58 / 12%)' : isDark ? '0 10px 28px rgb(0 0 0 / 32%)' : '0 8px 22px rgb(22 48 92 / 8%)',
    '--dw-shadow-strong': isDark ? '0 24px 64px rgb(0 0 0 / 48%)' : '0 24px 64px rgb(6 12 22 / 28%)',
    '--dw-motion-fast': '140ms',
    '--dw-motion-standard': '220ms',
    '--dw-motion-slow': '320ms',
  }
}

/** 将已解析的变量写入根元素，保证所有窗口使用同一份主题事实。 */
export function applyThemeCssVariables(element: HTMLElement, variables: ThemeCssVariables) {
  for (const [name, value] of Object.entries(variables)) element.style.setProperty(name, value)
}

/** 将轻量主题偏好转换为 Antdv Next 全局 Token。 */
export function createAntdvThemeConfig(
  preferences: ThemePreferences,
  isDark: boolean,
  fontFamily: string,
  hasBackground = false,
): NonNullable<ConfigProviderProps['theme']> {
  const colors = resolveThemeColors(preferences, isDark, hasBackground)
  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: colors.primary,
      colorInfo: colors.primary,
      colorBgLayout: colors.canvas,
      colorBgContainer: colors.surface,
      colorBgElevated: colors.surfaceElevated,
      colorBgContainerDisabled: colors.surfaceDisabled,
      colorText: colors.text,
      colorTextSecondary: colors.textSecondary,
      colorTextTertiary: colors.textTertiary,
      colorTextDisabled: colors.textDisabled,
      colorBorder: colors.border,
      colorBorderSecondary: colors.borderSecondary,
      controlItemBgHover: colors.hover,
      controlItemBgActive: colors.selected,
      borderRadius: preferences.style === 'comic' ? 14 : 8,
      fontSize: preferences.fontSize,
      fontFamily,
    },
  }
}