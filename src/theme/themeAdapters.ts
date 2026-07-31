/**
 * 主题方案适配器。
 * 同一主题变体同时派生 Antdv Next 配置与应用 CSS 变量，避免维护两份主题事实。
 */
import { theme as antdTheme, type ConfigProviderProps } from 'antdv-next'
import type { ThemeVariant } from '@shared/theme'

export type ThemeCssVariables = Record<`--dw-${string}`, string>

function withAlpha(color: string, alpha: number) {
  const normalizedColor = color.slice(0, 7)
  const alphaHex = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')
  return `${normalizedColor}${alphaHex}`
}

function getShadowTokens(level: ThemeVariant['effects']['shadow'], isDark: boolean) {
  if (level === 'none') return { default: 'none', soft: 'none', strong: 'none' }

  const soft = isDark
    ? '0 10px 28px rgb(0 0 0 / 32%)'
    : '0 8px 22px rgb(22 48 92 / 8%)'
  const strong = isDark
    ? '0 24px 64px rgb(0 0 0 / 48%)'
    : '0 24px 64px rgb(6 12 22 / 28%)'
  return level === 'strong'
    ? { default: strong, soft: strong, strong }
    : { default: soft, soft, strong }
}

/** 将主题变体转换为应用语义 CSS 变量。 */
export function createThemeCssVariables(
  variant: ThemeVariant,
  isDark: boolean,
): ThemeCssVariables {
  const { colors, effects, shape } = variant
  const shadows = getShadowTokens(effects.shadow, isDark)
  const motionFast = effects.motion ? '140ms' : '0.01ms'
  const motionStandard = effects.motion ? '220ms' : '0.01ms'
  const motionSlow = effects.motion ? '320ms' : '0.01ms'

  return {
    '--dw-color-primary': colors.primary,
    '--dw-color-primary-strong': colors.focus,
    '--dw-color-primary-soft': withAlpha(colors.primary, isDark ? 0.14 : 0.1),
    '--dw-color-on-accent': colors.onAccent,
    '--dw-color-success': colors.success,
    '--dw-color-success-soft': withAlpha(colors.success, isDark ? 0.14 : 0.1),
    '--dw-color-warning': colors.warning,
    '--dw-color-warning-soft': colors.warningSurface,
    '--dw-color-warning-border': colors.warningBorder,
    '--dw-color-error': colors.error,
    '--dw-color-error-soft': withAlpha(colors.error, isDark ? 0.14 : 0.1),
    '--dw-color-info': colors.info,
    '--dw-color-info-soft': withAlpha(colors.info, isDark ? 0.14 : 0.1),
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
    '--dw-radius': `${shape.borderRadius}px`,
    '--dw-font-size': `${shape.fontSize}px`,
    '--dw-shadow': shadows.default,
    '--dw-shadow-soft': shadows.soft,
    '--dw-shadow-strong': shadows.strong,
    '--dw-motion-fast': motionFast,
    '--dw-motion-standard': motionStandard,
    '--dw-motion-slow': motionSlow,
  }
}

/** 将已校验的变量写入指定根元素，调用方负责选择正确的明暗变体。 */
export function applyThemeCssVariables(
  element: HTMLElement,
  variables: ThemeCssVariables,
) {
  for (const [name, value] of Object.entries(variables)) element.style.setProperty(name, value)
}

/** 将主题变体转换为 Antdv Next 的动态主题配置。 */
export function createAntdvThemeConfig(
  variant: ThemeVariant,
  isDark: boolean,
  fontFamily: string,
): NonNullable<ConfigProviderProps['theme']> {
  const algorithms = [
    isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    ...(variant.shape.density === 'compact' ? [antdTheme.compactAlgorithm] : []),
  ]
  const shadows = getShadowTokens(variant.effects.shadow, isDark)
  const { colors, effects, shape } = variant

  return {
    algorithm: algorithms,
    token: {
      colorPrimary: colors.primary,
      colorSuccess: colors.success,
      colorWarning: colors.warning,
      colorError: colors.error,
      colorInfo: colors.info,
      colorBgLayout: colors.canvas,
      colorBgContainer: colors.surface,
      colorBgElevated: colors.surfaceElevated,
      colorBgContainerDisabled: colors.surfaceDisabled,
      colorBgMask: colors.overlay,
      colorText: colors.text,
      colorTextSecondary: colors.textSecondary,
      colorTextTertiary: colors.textTertiary,
      colorTextDisabled: colors.textDisabled,
      colorBorder: colors.border,
      colorBorderSecondary: colors.borderSecondary,
      colorSplit: colors.borderSecondary,
      colorTextLightSolid: colors.onAccent,
      colorHighlight: colors.highlight,
      controlItemBgHover: colors.hover,
      controlItemBgActive: colors.selected,
      controlOutline: colors.focus,
      borderRadius: shape.borderRadius,
      fontSize: shape.fontSize,
      fontFamily,
      motion: effects.motion,
      boxShadow: shadows.default,
      boxShadowSecondary: shadows.soft,
      boxShadowTertiary: shadows.soft,
    },
    components: {
      Switch: {
        trackHeight: 25,
        trackMinWidth: 50,
        trackPadding: 2,
        handleSize: 21,
        handleShadow: 'none',
      },
    },
  }
}