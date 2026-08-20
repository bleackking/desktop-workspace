<template>
  <ConfigProvider :locale="zhCN" :theme="themeConfig" :wave="{ disabled: true }">
    <ReminderAlertWindow v-if="windowMode === 'reminder-alert'" />
    <QuickCaptureWindow v-else-if="windowMode === 'quick-capture'" />
    <StickyNoteWindow v-else-if="windowMode === 'sticky'" />
    <CategoryManagerWindow v-else-if="windowMode === 'category-manager'" />
    <DesktopPetWindow v-else-if="windowMode === 'desktop-pet'" />
    <ScreenshotOverlayWindow v-else-if="windowMode === 'screenshot'" />
    <PinnedScreenshotWindow v-else-if="windowMode === 'screenshot-pin'" />
    <DesktopWorkspace v-else />
  </ConfigProvider>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'
import { ConfigProvider } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { createDefaultThemePreferences } from '@shared/theme'
import ReminderAlertWindow from './app/components/ReminderAlertWindow.vue'
import CategoryManagerWindow from './app/components/CategoryManagerWindow.vue'
import QuickCaptureWindow from './app/components/QuickCaptureWindow.vue'
import StickyNoteWindow from './app/components/StickyNoteWindow.vue'
import DesktopPetWindow from './app/components/DesktopPetWindow.vue'
import { useApplicationStore } from './stores/application'
import { applyThemeCssVariables, createAntdvThemeConfig, createThemeCssVariables } from './theme/themeAdapters'
import { installGlobalButtonBurstEffect } from './utils/buttonBurstEffect'
import DesktopWorkspace from './views/desktopWorkspace/index.vue'

// 截图标注引擎体积较大，仅在截图或贴图窗口中按需加载。
const ScreenshotOverlayWindow = defineAsyncComponent(
  () => import('./app/components/ScreenshotOverlayWindow.vue'),
)
const PinnedScreenshotWindow = defineAsyncComponent(
  () => import('./app/components/PinnedScreenshotWindow.vue'),
)

const applicationStore = useApplicationStore()
const desktopPlatform = window.desktopWorkspace.app.platform
const interfaceFontFamily = desktopPlatform === 'macos'
  ? "-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif"
  : "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif"
const windowMode = new URLSearchParams(window.location.search).get('window')
const isStickyWindow = windowMode === 'sticky'
const isDesktopPetWindow = windowMode === 'desktop-pet'
const isScreenshotUtilityWindow =
  windowMode === 'screenshot' || windowMode === 'screenshot-pin'
const systemPrefersDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
const preferences = computed(() => applicationStore.settingsSnapshot?.settings.themePreferences ?? createDefaultThemePreferences())
const isDark = computed(() => !isStickyWindow && (preferences.value.appearanceMode === 'dark' || (preferences.value.appearanceMode === 'system' && systemPrefersDark.value)))
const themeBackgroundUrl = computed(() => applicationStore.themeBackgroundUrl)
const hasThemeBackground = computed(
  () =>
    !isStickyWindow &&
    !isDesktopPetWindow &&
    !isScreenshotUtilityWindow &&
    Boolean(themeBackgroundUrl.value),
)
const themeConfig = computed(() => createAntdvThemeConfig(
  preferences.value,
  isDark.value,
  interfaceFontFamily,
  hasThemeBackground.value,
))
const isTranslucentSidebar = computed(() => !windowMode && Boolean(applicationStore.settingsSnapshot?.settings.translucentSidebar) && Boolean(applicationStore.appearanceCapabilities?.supportsTranslucentSidebar) && !applicationStore.appearanceCapabilities?.prefersReducedTransparency)
let removeSettingsListener: (() => void) | undefined
let removeCapabilitiesListener: (() => void) | undefined
let removeRestoreListener: (() => void) | undefined
let removeButtonBurstEffect: (() => void) | undefined
const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')

/** 清理已应用的背景图，避免切换或移除背景后残留旧画面。 */
function clearBackground() {
  const root = document.documentElement
  root.dataset.hasThemeBackground = 'false'
  root.style.removeProperty('--dw-app-background-image')
}

/** 将全局状态中已加载的图片应用到主工作台。 */
function applyBackground(dataUrl: string | null) {
  clearBackground()
  if (!dataUrl || isStickyWindow || isDesktopPetWindow || isScreenshotUtilityWindow) return

  const root = document.documentElement
  root.style.setProperty('--dw-app-background-image', `url("${dataUrl}")`)
  root.dataset.hasThemeBackground = 'true'
}
function handleSystemThemeChange(event: MediaQueryListEvent) { systemPrefersDark.value = event.matches }
watch(
  [preferences, isDark, themeBackgroundUrl],
  ([value, dark, backgroundUrl]) => {
    const root = document.documentElement
    root.dataset.platform = desktopPlatform
    root.dataset.windowMode = windowMode ?? 'main'
    root.dataset.theme = dark ? 'dark' : 'light'
    root.dataset.themeStyle = value.style
    applyThemeCssVariables(
      root,
      createThemeCssVariables(value, dark, Boolean(backgroundUrl) && !isStickyWindow),
    )
    applyBackground(backgroundUrl)
  },
  { immediate: true },
)
watch(isTranslucentSidebar, (enabled) => { document.documentElement.dataset.translucentSidebar = enabled ? 'true' : 'false' }, { immediate: true })
async function notifyAppearanceReady() { await nextTick(); await new Promise<void>((resolve) => requestAnimationFrame(() => resolve())); await window.desktopWorkspace.windows.appearanceReady() }
dayjs.locale('zh-cn')
onMounted(async () => {
  if (isScreenshotUtilityWindow) return
  if (!isDesktopPetWindow) {
    removeButtonBurstEffect = installGlobalButtonBurstEffect({
      isEnabled: () =>
        applicationStore.settingsSnapshot?.settings.happyWorkEffectsEnabled === true,
    })
  }
  removeSettingsListener = window.desktopWorkspace.app.onSettingsChanged((snapshot) =>
    applicationStore.applySettingsSnapshot(snapshot),
  )
  removeCapabilitiesListener = window.desktopWorkspace.app.onAppearanceCapabilitiesChanged(
    (capabilities) => applicationStore.applyAppearanceCapabilities(capabilities),
  )
  removeRestoreListener = window.desktopWorkspace.app.onDataRestored(() => window.location.reload())
  darkModeQuery.addEventListener('change', handleSystemThemeChange)
  await applicationStore.initialize()
  await notifyAppearanceReady()
})
onBeforeUnmount(() => {
  clearBackground()
  removeButtonBurstEffect?.()
  removeSettingsListener?.()
  removeCapabilitiesListener?.()
  removeRestoreListener?.()
  darkModeQuery.removeEventListener('change', handleSystemThemeChange)
})
</script>
