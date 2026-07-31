/**
 * 工作台应用级状态。
 * 统一保存健康信息与类型化设置快照，供所有窗口共享相同主题和状态提示。
 */
import { defineStore } from 'pinia'
import type {
  ApplicationAppearanceCapabilities,
  ApplicationHealth,
} from '@shared/ipc'
import type { ApplicationSettingsSnapshot, UpdateApplicationSettingsInput } from '@shared/settings'

export const useApplicationStore = defineStore('application', {
  state: () => ({
    health: undefined as ApplicationHealth | undefined,
    appearanceCapabilities: undefined as ApplicationAppearanceCapabilities | undefined,
    settingsSnapshot: undefined as ApplicationSettingsSnapshot | undefined,
    healthError: '',
    settingsError: '',
  }),
  actions: {
    async initialize() {
      try {
        const [health, settingsSnapshot, appearanceCapabilities] = await Promise.all([
          window.desktopWorkspace.app.getHealth(),
          window.desktopWorkspace.app.getSettings(),
          window.desktopWorkspace.app.getAppearanceCapabilities(),
        ])
        this.health = health
        this.settingsSnapshot = settingsSnapshot
        this.appearanceCapabilities = appearanceCapabilities
        this.healthError = ''
        this.settingsError = ''
      } catch {
        this.healthError = '本地数据库尚未就绪，请查看应用日志后重试。'
      }
    },
    applySettingsSnapshot(snapshot: ApplicationSettingsSnapshot) {
      this.settingsSnapshot = snapshot
      this.settingsError = ''
    },
    applyAppearanceCapabilities(capabilities: ApplicationAppearanceCapabilities) {
      this.appearanceCapabilities = capabilities
    },
    async updateSettings(input: UpdateApplicationSettingsInput) {
      try {
        const snapshot = await window.desktopWorkspace.app.updateSettings(input)
        this.applySettingsSnapshot(snapshot)
        return snapshot
      } catch {
        this.settingsError = '设置保存失败，请稍后重试。'
        throw new Error(this.settingsError)
      }
    },
  },
})
