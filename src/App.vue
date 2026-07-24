<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { ConfigProvider } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { useApplicationStore } from './stores/application'
import QuickCaptureSample from './app/components/QuickCaptureSample.vue'
import StickyPreviewSample from './app/components/StickyPreviewSample.vue'
import DesktopWorkspace from './views/desktopWorkspace/index.vue'

const applicationStore = useApplicationStore()
const windowMode = computed(() => new URLSearchParams(window.location.search).get('window'))
const waveConfig = { disabled: true }
const themeConfig = {
  token: {
    colorPrimary: '#3574f6',
    borderRadius: 8,
    fontFamily: "'Microsoft YaHei UI', 'Microsoft YaHei', 'PingFang SC', sans-serif",
  },
}

dayjs.locale('zh-cn')
onMounted(() => applicationStore.refreshHealth())
</script>

<template>
  <ConfigProvider :locale="zhCN" :theme="themeConfig" :wave="waveConfig">
    <QuickCaptureSample v-if="windowMode === 'quick-capture'" />
    <StickyPreviewSample v-else-if="windowMode === 'sticky-preview'" />
    <DesktopWorkspace v-else />
  </ConfigProvider>
</template>

