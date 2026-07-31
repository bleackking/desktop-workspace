import type { ThemeScheme, ThemeVariant } from '@shared/theme'

/** 复制可编辑主题数据，避免草稿修改共享常量或响应式 Store 中的原对象。 */
function cloneThemeVariant(variant: ThemeVariant): ThemeVariant {
  return {
    colors: { ...variant.colors },
    shape: { ...variant.shape },
    effects: { ...variant.effects },
  }
}

export function cloneThemeScheme(scheme: ThemeScheme): ThemeScheme {
  return {
    ...scheme,
    light: cloneThemeVariant(scheme.light),
    dark: cloneThemeVariant(scheme.dark),
  }
}
