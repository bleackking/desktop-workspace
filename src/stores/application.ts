/**
 * 工作台应用级状态。
 * 健康信息只用于展示技术基线状态，不作为业务数据缓存。
 */
import { defineStore } from 'pinia'
import type { ApplicationHealth } from '../../shared/ipc'

export const useApplicationStore = defineStore('application', {
  state: () => ({
    health: undefined as ApplicationHealth | undefined,
    healthError: '',
  }),
  actions: {
    async refreshHealth() {
      try {
        this.health = await window.desktopWorkspace.app.getHealth()
        this.healthError = ''
      } catch {
        this.healthError = '本地数据库尚未就绪，请查看应用日志后重试。'
      }
    },
  },
})
