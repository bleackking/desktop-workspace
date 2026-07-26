/**
 * 单计时器提醒调度器。
 * 数据库实例为事实来源，内存只持有最近一次触发。
 */
import type { MissedReminderPolicy } from '../../../shared/settings'
import type { ReminderService } from '../services/reminderService'

export class ReminderScheduler {
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly service: ReminderService,
    private readonly notify: (title: string, instanceId: string) => void,
    private readonly getMissedReminderPolicy: () => MissedReminderPolicy,
  ) {}

  start() {
    this.service.recoverMissed(
      new Date().toISOString(),
      this.getMissedReminderPolicy(),
    )
    this.scheduleNext()
  }

  stop() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = undefined
  }

  rescan() {
    this.stop()
    this.scheduleNext()
  }

  private scheduleNext() {
    const next = this.service.getNextScheduled()
    const delay = next
      ? Math.min(Math.max(new Date(next.triggerAt).getTime() - Date.now(), 0), 60 * 60 * 1000)
      : 60 * 1000
    this.timer = setTimeout(() => this.fireDue(), delay)
  }

  private fireDue() {
    for (const reminder of this.service.claimDue(new Date().toISOString())) {
      this.notify(reminder.title, reminder.id)
    }
    this.scheduleNext()
  }
}
