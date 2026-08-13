/** 提醒业务服务：连接纯函数解析器、规则实例与调度器。 */
import type {
  CreateReminderInput,
  ParseReminderInput,
  RecurringReminderAction,
  ReminderAgendaQuery,
  ReminderParseResult,
} from '@shared/reminders'
import type { MissedReminderPolicy } from '@shared/settings'
import { parseChineseReminder } from '../reminders/chineseReminderParser'
import { ReminderRepository } from '../repositories/reminderRepository'

export class ReminderService {
  constructor(private readonly repository: ReminderRepository) {}

  parse(input: ParseReminderInput): ReminderParseResult {
    return parseChineseReminder(input.text, new Date(), input.timezone)
  }

  create(input: CreateReminderInput) {
    return input.recurrence
      ? {
        reminder: this.repository.createRecurring({ ...input, recurrence: input.recurrence }),
        replacedInstanceIds: [],
      }
      : this.repository.createOnce(input)
  }

  listAgenda(query: ReminderAgendaQuery) {
    return this.repository.listAgenda(query)
  }

  claimDue(now: string) {
    return this.repository.claimDue(now)
  }

  recoverMissed(now: string, policy: MissedReminderPolicy) {
    this.repository.normalizeOnceReminders(now)
    this.repository.ensureRecurringSchedules(now)
    return this.repository.recoverMissed(now, policy)
  }

  getNextScheduled() {
    return this.repository.getNextScheduled()
  }

  /** 条目从归档/删除恢复后，作废归档期间过期的提醒并重排周期规则。 */
  resumeItemReminders(itemId: string) {
    this.repository.resumeItemReminders(itemId, new Date().toISOString())
  }

  complete(instanceId: string) {
    this.repository.handle(instanceId, 'completed')
  }

  dismiss(instanceId: string) {
    this.repository.handle(instanceId, 'dismissed')
  }

  snooze(instanceId: string, minutes: number) {
    return this.repository.snooze(instanceId, minutes)
  }

  listRules(itemId: string) {
    return this.repository.listRules(itemId)
  }

  updateRecurring(ruleId: string, action: RecurringReminderAction) {
    return this.repository.updateRecurring(ruleId, action)
  }
}
