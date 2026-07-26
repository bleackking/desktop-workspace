<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ConfigProvider, theme as antdTheme } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import QuickCaptureWindow from './app/components/QuickCaptureWindow.vue'
import StickyNoteWindow from './app/components/StickyNoteWindow.vue'
import { useApplicationStore } from './stores/application'
import DesktopWorkspace from './views/desktopWorkspace/index.vue'

const applicationStore = useApplicationStore()
const windowMode = computed(() => new URLSearchParams(window.location.search).get('window'))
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
    fontFamily: "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif",
  },
}))
const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')
let removeSettingsListener: (() => void) | undefined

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

dayjs.locale('zh-cn')
onMounted(async () => {
  await applicationStore.initialize()
  removeSettingsListener = window.desktopWorkspace.app.onSettingsChanged((snapshot) => {
    applicationStore.applySettingsSnapshot(snapshot)
  })
  darkModeQuery.addEventListener('change', handleSystemThemeChange)
})

onBeforeUnmount(() => {
  removeSettingsListener?.()
  darkModeQuery.removeEventListener('change', handleSystemThemeChange)
})
</script>

<template>
  <ConfigProvider :locale="zhCN" :theme="themeConfig" :wave="waveConfig">
    <QuickCaptureWindow v-if="windowMode === 'quick-capture'" />
    <StickyNoteWindow v-else-if="windowMode === 'sticky'" />
    <DesktopWorkspace v-else />
  </ConfigProvider>
</template>
