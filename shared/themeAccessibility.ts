import type { ThemeScheme, ThemeVariant } from './theme'

export type ThemeVariantMode = 'light' | 'dark'
export type ThemeContrastSeverity = 'critical' | 'warning'

export interface ThemeContrastIssue {
  variantMode: ThemeVariantMode
  severity: ThemeContrastSeverity
  key: string
  label: string
  ratio: number
  minimumRatio: number
  message: string
}

interface RgbColor {
  red: number
  green: number
  blue: number
  alpha: number
}

interface ContrastCheck {
  key: string
  label: string
  foreground: keyof ThemeVariant['colors']
  background: keyof ThemeVariant['colors']
  minimumRatio: number
  severity: ThemeContrastSeverity
}

const CONTRAST_CHECKS: readonly ContrastCheck[] = [
  {
    key: 'text-on-canvas',
    label: '正文与页面背景',
    foreground: 'text',
    background: 'canvas',
    minimumRatio: 4.5,
    severity: 'critical',
  },
  {
    key: 'text-on-surface',
    label: '正文与内容表面',
    foreground: 'text',
    background: 'surface',
    minimumRatio: 4.5,
    severity: 'critical',
  },
  {
    key: 'focus-on-canvas',
    label: '焦点轮廓与页面背景',
    foreground: 'focus',
    background: 'canvas',
    minimumRatio: 3,
    severity: 'critical',
  },
  {
    key: 'focus-on-surface',
    label: '焦点轮廓与内容表面',
    foreground: 'focus',
    background: 'surface',
    minimumRatio: 3,
    severity: 'critical',
  },
  {
    key: 'secondary-text',
    label: '辅助文字与内容表面',
    foreground: 'textSecondary',
    background: 'surface',
    minimumRatio: 4.5,
    severity: 'warning',
  },
  {
    key: 'accent-text',
    label: '强调色文字与品牌色',
    foreground: 'onAccent',
    background: 'primary',
    minimumRatio: 4.5,
    severity: 'warning',
  },
  {
    key: 'success-status',
    label: '成功状态与内容表面',
    foreground: 'success',
    background: 'surface',
    minimumRatio: 3,
    severity: 'warning',
  },
  {
    key: 'warning-status',
    label: '警告状态与内容表面',
    foreground: 'warning',
    background: 'surface',
    minimumRatio: 3,
    severity: 'warning',
  },
  {
    key: 'error-status',
    label: '错误状态与内容表面',
    foreground: 'error',
    background: 'surface',
    minimumRatio: 3,
    severity: 'warning',
  },
  {
    key: 'info-status',
    label: '信息状态与内容表面',
    foreground: 'info',
    background: 'surface',
    minimumRatio: 3,
    severity: 'warning',
  },
]

function parseHexColor(color: string): RgbColor {
  return {
    red: Number.parseInt(color.slice(1, 3), 16),
    green: Number.parseInt(color.slice(3, 5), 16),
    blue: Number.parseInt(color.slice(5, 7), 16),
    alpha: color.length === 9 ? Number.parseInt(color.slice(7, 9), 16) / 255 : 1,
  }
}

function compositeColor(foreground: RgbColor, background: RgbColor): RgbColor {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha)
  if (alpha === 0) return { red: 0, green: 0, blue: 0, alpha: 0 }

  return {
    red:
      (foreground.red * foreground.alpha +
        background.red * background.alpha * (1 - foreground.alpha)) /
      alpha,
    green:
      (foreground.green * foreground.alpha +
        background.green * background.alpha * (1 - foreground.alpha)) /
      alpha,
    blue:
      (foreground.blue * foreground.alpha +
        background.blue * background.alpha * (1 - foreground.alpha)) /
      alpha,
    alpha,
  }
}

function resolveOpaqueColor(color: string, baseColor: RgbColor) {
  return compositeColor(parseHexColor(color), baseColor)
}

function resolveLuminance(color: RgbColor) {
  const normalizeChannel = (channel: number) => {
    const normalized = channel / 255
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4
  }

  return (
    0.2126 * normalizeChannel(color.red) +
    0.7152 * normalizeChannel(color.green) +
    0.0722 * normalizeChannel(color.blue)
  )
}

function calculateContrastRatio(
  foreground: string,
  background: string,
  variantMode: ThemeVariantMode,
) {
  const baseColor =
    variantMode === 'dark'
      ? { red: 0, green: 0, blue: 0, alpha: 1 }
      : { red: 255, green: 255, blue: 255, alpha: 1 }
  const opaqueBackground = resolveOpaqueColor(background, baseColor)
  const opaqueForeground = resolveOpaqueColor(
    foreground,
    opaqueBackground,
  )
  const foregroundLuminance = resolveLuminance(opaqueForeground)
  const backgroundLuminance = resolveLuminance(opaqueBackground)
  const lighter = Math.max(foregroundLuminance, backgroundLuminance)
  const darker = Math.min(foregroundLuminance, backgroundLuminance)
  return (lighter + 0.05) / (darker + 0.05)
}

export function auditThemeVariantContrast(
  variant: ThemeVariant,
  variantMode: ThemeVariantMode,
): ThemeContrastIssue[] {
  return CONTRAST_CHECKS.flatMap((check) => {
    const ratio = calculateContrastRatio(
      variant.colors[check.foreground],
      variant.colors[check.background],
      variantMode,
    )
    if (ratio >= check.minimumRatio) return []

    const roundedRatio = Number(ratio.toFixed(2))
    return [
      {
        variantMode,
        severity: check.severity,
        key: check.key,
        label: check.label,
        ratio: roundedRatio,
        minimumRatio: check.minimumRatio,
        message: `${check.label}对比度为 ${roundedRatio}:1，建议至少 ${check.minimumRatio}:1。`,
      },
    ]
  })
}

export function auditThemeSchemeContrast(scheme: ThemeScheme) {
  return [
    ...auditThemeVariantContrast(scheme.light, 'light'),
    ...auditThemeVariantContrast(scheme.dark, 'dark'),
  ]
}

export function hasCriticalThemeContrastIssues(scheme: ThemeScheme) {
  return auditThemeSchemeContrast(scheme).some((issue) => issue.severity === 'critical')
}

/**
 * 旧设置或异常主题即使绕过编辑器，也不能让正文和恢复入口失去可读性。
 */
export function resolveSafeThemeVariant(
  variant: ThemeVariant,
  fallback: ThemeVariant,
  variantMode: ThemeVariantMode,
) {
  const hasCriticalIssue = auditThemeVariantContrast(variant, variantMode).some(
    (issue) => issue.severity === 'critical',
  )
  return hasCriticalIssue ? fallback : variant
}
