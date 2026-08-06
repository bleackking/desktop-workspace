/**
 * 自定义提醒浮窗适配器。
 * 到期提醒统一交由应用窗口展示，避免受系统通知样式与操作能力限制。
 */
import { shell } from 'electron'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { WindowManager } from '../windows/windowManager'

export function createReminderNotifier(
  windowManager: WindowManager,
  settingsService: ApplicationSettingsService,
) {
  return (title: string, instanceId: string, itemId: string) => {
    if (settingsService.getApplicationSettings().notificationSound) shell.beep()
    windowManager.openReminderAlert({ instanceId, itemId, title })
    // 提醒触发后实例状态已变为 fired，同步通知主窗口刷新“今日提醒”。
    windowManager.broadcastRemindersChanged()
  }
}
