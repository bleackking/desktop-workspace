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
import type { ThemeBackground } from '@shared/theme'

export const useApplicationStore = defineStore('application', {
  state: () => ({
    health: undefined as ApplicationHealth | undefined,
    appearanceCapabilities: undefined as ApplicationAppearanceCapabilities | undefined,
    settingsSnapshot: undefined as ApplicationSettingsSnapshot | undefined,
    themeBackgroundUrl: null as string | null,
    themeBackgroundUpdatedAt: null as number | null,
    themeBackgroundLoadGeneration: 0,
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
        // 背景图属于非首屏资源，基础设置就绪后异步读取，避免更新重启时阻塞主窗口显示。
        void this.loadThemeBackground(settingsSnapshot.settings.themePreferences.background)
        this.healthError = ''
        this.settingsError = ''
      } catch {
        this.healthError = '本地数据库尚未就绪，请查看应用日志后重试。'
      }
    },
    applySettingsSnapshot(snapshot: ApplicationSettingsSnapshot) {
      this.settingsSnapshot = snapshot
      this.settingsError = ''
      void this.loadThemeBackground(snapshot.settings.themePreferences.background)
    },
    async refreshThemeBackground() {
      const snapshot = await window.desktopWorkspace.app.getSettings()
      this.settingsSnapshot = snapshot
      this.settingsError = ''
      await this.loadThemeBackground(snapshot.settings.themePreferences.background)
    },
    /** 统一读取背景图片，并避免普通设置保存时重复加载造成背景闪烁。 */
    async loadThemeBackground(background: ThemeBackground | null) {
      if (!background) {
        this.themeBackgroundLoadGeneration += 1
        this.themeBackgroundUrl = null
        this.themeBackgroundUpdatedAt = null
        return
      }

      if (
        this.themeBackgroundUrl &&
        this.themeBackgroundUpdatedAt === background.updatedAt
      ) {
        return
      }

      const generation = ++this.themeBackgroundLoadGeneration

      try {
        const data = await window.desktopWorkspace.app.getThemeBackground(background.updatedAt)
        if (generation !== this.themeBackgroundLoadGeneration) return

        const currentBackground = this.settingsSnapshot?.settings.themePreferences.background
        if (data && currentBackground?.updatedAt === background.updatedAt) {
          this.themeBackgroundUrl = data.dataUrl
          this.themeBackgroundUpdatedAt = background.updatedAt
        }
      } catch {
        if (generation !== this.themeBackgroundLoadGeneration) return

        const currentBackground = this.settingsSnapshot?.settings.themePreferences.background
        if (currentBackground?.updatedAt === background.updatedAt) {
          this.themeBackgroundUrl = null
          this.themeBackgroundUpdatedAt = null
        }
      }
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
