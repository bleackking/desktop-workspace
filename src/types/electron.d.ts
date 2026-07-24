/**
 * Electron 预加载 API 的渲染进程类型声明。
 */
import type { DesktopWorkspaceApi } from '../../shared/ipc'

declare global {
  interface Window {
    desktopWorkspace: DesktopWorkspaceApi
  }
}

export {}
