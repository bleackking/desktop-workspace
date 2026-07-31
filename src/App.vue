<template>
  <ConfigProvider :locale="zhCN" :theme="themeConfig" :wave="waveConfig">
    <ReminderAlertWindow v-if="windowMode === 'reminder-alert'" />
    <QuickCaptureWindow v-else-if="windowMode === 'quick-capture'" />
    <StickyNoteWindow v-else-if="windowMode === 'sticky'" />
    <DesktopWorkspace v-else />
  </ConfigProvider>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ConfigProvider } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import {
  DEFAULT_THEME_SCHEME,
  createDefaultThemePreferences,
  resolveThemeScheme,
  type ThemeVariant,
} from '@shared/theme'
import { resolveSafeThemeVariant } from '@shared/themeAccessibility'
import ReminderAlertWindow from './app/components/ReminderAlertWindow.vue'
import QuickCaptureWindow from './app/components/QuickCaptureWindow.vue'
import StickyNoteWindow from './app/components/StickyNoteWindow.vue'
import { useApplicationStore } from './stores/application'
import {
  applyThemeCssVariables,
  createAntdvThemeConfig,
  createThemeCssVariables,
} from './theme/themeAdapters'
import DesktopWorkspace from './views/desktopWorkspace/index.vue'

const applicationStore = useApplicationStore()
const desktopPlatform = window.desktopWorkspace.app.platform
const interfaceFontFamily =
  desktopPlatform === 'macos'
    ? "-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif"
    : "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif"
document.documentElement.dataset.platform = desktopPlatform
const windowParameters = new URLSearchParams(window.location.search)
const windowMode = computed(() => windowParameters.get('window'))
document.documentElement.dataset.windowMode = windowMode.value ?? 'main'
const isStickyWindow = computed(() => windowMode.value === 'sticky')
const isTranslucentSidebar = computed(
  () =>
    !windowMode.value &&
    Boolean(applicationStore.settingsSnapshot?.settings.translucentSidebar) &&
    Boolean(applicationStore.appearanceCapabilities?.supportsTranslucentSidebar) &&
    !applicationStore.appearanceCapabilities?.prefersReducedTransparency,
)
const systemPrefersDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
const waveConfig = { disabled: true }
const themePreferences = computed(
  () =>
    applicationStore.settingsSnapshot?.settings.themePreferences ??
    createDefaultThemePreferences(),
)
const isDarkTheme = computed(() => {
  const appearanceMode = themePreferences.value.appearanceMode
  return appearanceMode === 'dark' || (appearanceMode === 'system' && systemPrefersDark.value)
})
const activeThemeScheme = computed(() => resolveThemeScheme(themePreferences.value))
const activeThemeVariant = computed<ThemeVariant>(() =>
  isDarkTheme.value ? activeThemeScheme.value.dark : activeThemeScheme.value.light,
)
const renderedThemeVariant = computed<ThemeVariant>(() => {
  if (!isStickyWindow.value) return activeThemeVariant.value
  // 便签仅隔离主题颜色，字号、密度和动画偏好仍与应用保持一致。
  return { ...activeThemeVariant.value, colors: DEFAULT_THEME_SCHEME.light.colors }
})
const isRenderedThemeDark = computed(() => !isStickyWindow.value && isDarkTheme.value)
const themeConfig = computed(() =>
  createAntdvThemeConfig(
    renderedThemeVariant.value,
    isRenderedThemeDark.value,
    interfaceFontFamily,
  ),
)
const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')
let removeSettingsListener: (() => void) | undefined
let removeAppearanceCapabilitiesListener: (() => void) | undefined
let removeDataRestoredListener: (() => void) | undefined

function handleSystemThemeChange(event: MediaQueryListEvent) {
  systemPrefersDark.value = event.matches
}

watch(
  [renderedThemeVariant, isRenderedThemeDark],
  ([variant, isDark]) => {
    const rootElement = document.documentElement
    rootElement.dataset.theme = isDark ? 'dark' : 'light'
    rootElement.dataset.motion = variant.effects.motion ? 'enabled' : 'disabled'
    applyThemeCssVariables(rootElement, createThemeCssVariables(variant, isDark))
  },
  { immediate: true },
)

watch(
  isTranslucentSidebar,
  (enabled) => {
    // 仅主窗口启用半透明外壳，快速记录与桌面便签继续使用独立背景。
    document.documentElement.dataset.translucentSidebar = enabled ? 'true' : 'false'
  },
  { immediate: true },
)

/** 等待主题变量完成首帧布局后再通知主进程显示窗口。 */
async function notifyWindowAppearanceReady() {
  await nextTick()
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  await window.desktopWorkspace.windows.appearanceReady()
}

dayjs.locale('zh-cn')
onMounted(async () => {
  removeSettingsListener = window.desktopWorkspace.app.onSettingsChanged((snapshot) => {
    applicationStore.applySettingsSnapshot(snapshot)
  })
  removeAppearanceCapabilitiesListener =
    window.desktopWorkspace.app.onAppearanceCapabilitiesChanged((capabilities) => {
      applicationStore.applyAppearanceCapabilities(capabilities)
    })
  removeDataRestoredListener = window.desktopWorkspace.app.onDataRestored(() => {
    // 快速记录窗口保留独立草稿，恢复后重新载入以读取备份中的最新状态。
    if (windowMode.value === 'quick-capture') window.location.reload()
  })
  darkModeQuery.addEventListener('change', handleSystemThemeChange)
  await applicationStore.initialize()
  await notifyWindowAppearanceReady()
})

onBeforeUnmount(() => {
  removeSettingsListener?.()
  removeAppearanceCapabilitiesListener?.()
  removeDataRestoredListener?.()
  darkModeQuery.removeEventListener('change', handleSystemThemeChange)
})
</script>
