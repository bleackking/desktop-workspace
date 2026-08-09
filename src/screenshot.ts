/** 截图专用渲染入口，避免加载主工作台、状态仓库和组件库运行时代码。 */
import { createApp } from 'vue'
import PinnedScreenshotWindow from './app/components/PinnedScreenshotWindow.vue'
import ScreenshotOverlayWindow from './app/components/ScreenshotOverlayWindow.vue'
import './screenshot.css'

const windowMode = new URLSearchParams(window.location.search).get('window')
const root = document.documentElement
root.dataset.platform = window.desktopWorkspace.app.platform
root.dataset.windowMode = windowMode ?? 'screenshot'

const windowComponent =
  windowMode === 'screenshot-pin' ? PinnedScreenshotWindow : ScreenshotOverlayWindow

createApp(windowComponent).mount('#app')
