<template>
  <ConfigProvider :locale="zhCN" :theme="themeConfig" :wave="waveConfig">
    <ReminderAlertWindow v-if="windowMode === 'reminder-alert'" />
    <QuickCaptureWindow v-else-if="windowMode === 'quick-capture'" />
    <StickyNoteWindow v-else-if="windowMode === 'sticky'" />
    <DesktopWorkspace v-else />
  </ConfigProvider>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ConfigProvider, theme as antdTheme } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import ReminderAlertWindow from './app/components/ReminderAlertWindow.vue'
import QuickCaptureWindow from './app/components/QuickCaptureWindow.vue'
import StickyNoteWindow from './app/components/StickyNoteWindow.vue'
import { useApplicationStore } from './stores/application'
import DesktopWorkspace from './views/desktopWorkspace/index.vue'

const applicationStore = useApplicationStore()
const desktopPlatform = window.desktopWorkspace.app.platform
const interfaceFontFamily =
  desktopPlatform === 'macos'
    ? "-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif"
    : "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif"
document.documentElement.dataset.platform = desktopPlatform
const windowMode = computed(() => new URLSearchParams(window.location.search).get('window'))
document.documentElement.dataset.windowMode = windowMode.value ?? 'main'
const isTranslucentSidebar = computed(
  () => !windowMode.value && Boolean(applicationStore.settingsSnapshot?.settings.translucentSidebar),
)
const systemPrefersDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
const waveConfig = { disabled: true }
const isDarkTheme = computed(() => {
  const theme = applicationStore.settingsSnapshot?.settings.theme ?? 'system'
  return theme === 'dark' || (theme === 'system' && systemPrefersDark.value)
})
const themeConfig = computed(() => ({
  algorithm: isDarkTheme.value ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: '#3574f6',
    borderRadius: 8,
    fontFamily: interfaceFontFamily,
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
}))
const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')
let removeSettingsListener: (() => void) | undefined
let removeDataRestoredListener: (() => void) | undefined

function handleSystemThemeChange(event: MediaQueryListEvent) {
  systemPrefersDark.value = event.matches
}

watch(
  isDarkTheme,
  (isDark) => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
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

dayjs.locale('zh-cn')
onMounted(async () => {
  await applicationStore.initialize()
  removeSettingsListener = window.desktopWorkspace.app.onSettingsChanged((snapshot) => {
    applicationStore.applySettingsSnapshot(snapshot)
  })
  removeDataRestoredListener = window.desktopWorkspace.app.onDataRestored(() => {
    // 快速记录窗口保留独立草稿，恢复后重新载入以读取备份中的最新状态。
    if (windowMode.value === 'quick-capture') window.location.reload()
  })
  darkModeQuery.addEventListener('change', handleSystemThemeChange)
})

onBeforeUnmount(() => {
  removeSettingsListener?.()
  removeDataRestoredListener?.()
  darkModeQuery.removeEventListener('change', handleSystemThemeChange)
})
</script>
