/**
 * 单计时器提醒调度器。
 * 数据库实例为事实来源，内存只持有最近一次触发。
 */
import type { MissedReminderPolicy } from '@shared/settings'
import type { LocalLogger } from '../logging/localLogger'
import type { ReminderService } from '../services/reminderService'

export class ReminderScheduler {
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly service: ReminderService,
    private readonly notify: (title: string, instanceId: string, itemId: string) => void,
    private readonly getMissedReminderPolicy: () => MissedReminderPolicy,
    private readonly logger?: LocalLogger,
  ) {}

  start() {
    const recovered = this.service.recoverMissed(
      new Date().toISOString(),
      this.getMissedReminderPolicy(),
    )
    this.logger?.info('reminder.scheduler.started', {
      recoveredCount: recovered.length,
    })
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
    try {
      for (const reminder of this.service.claimDue(new Date().toISOString())) {
        this.notify(reminder.title, reminder.id, reminder.itemId)
        this.logger?.info('reminder.notification.triggered', {
          instanceId: reminder.id,
          ruleId: reminder.ruleId,
          triggerAt: reminder.triggerAt,
        })
      }
    } catch (error) {
      this.logger?.error('reminder.scheduler.failed', error)
    } finally {
      this.scheduleNext()
    }
  }
}
