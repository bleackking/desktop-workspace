/**
 * 系统提醒通知适配器。
 * 操作按钮在不支持的平台会自动降级，用户仍可在应用内处理提醒。
 */
import { Notification } from 'electron'
import type { ReminderScheduler } from '../reminders/reminderScheduler'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { ReminderService } from '../services/reminderService'
import type { WindowManager } from '../windows/windowManager'

export function createReminderNotifier(
  reminderService: ReminderService,
  getScheduler: () => ReminderScheduler | undefined,
  windowManager: WindowManager,
  settingsService: ApplicationSettingsService,
) {
  return (title: string, instanceId: string) => {
    if (!Notification.isSupported()) return

    const notification = new Notification({
      title: '桌面工作台提醒',
      body: title,
      silent: !settingsService.getApplicationSettings().notificationSound,
      actions: [
        { type: 'button', text: '完成' },
        { type: 'button', text: '稍后 10 分钟' },
        { type: 'button', text: '忽略' },
      ],
    })

    notification.on('click', () => windowManager.showMainWindow())
    notification.on('action', (_event, index) => {
      if (index === 0) reminderService.complete(instanceId)
      if (index === 1) reminderService.snooze(instanceId, 10)
      if (index === 2) reminderService.dismiss(instanceId)
      getScheduler()?.rescan()
    })
    notification.show()
  }
}
