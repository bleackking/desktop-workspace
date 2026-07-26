/** 提醒业务服务：连接纯函数解析器、规则实例与调度器。 */
import type {
  CreateReminderInput,
  ParseReminderInput,
  ReminderAgendaQuery,
  ReminderParseResult,
} from '../../../shared/reminders'
import type { MissedReminderPolicy } from '../../../shared/settings'
import { parseChineseReminder } from '../reminders/chineseReminderParser'
import { ReminderRepository } from '../repositories/reminderRepository'

export class ReminderService {
  constructor(private readonly repository: ReminderRepository) {}

  parse(input: ParseReminderInput): ReminderParseResult {
    return parseChineseReminder(input.text, new Date(), input.timezone)
  }

  create(input: CreateReminderInput) {
    return this.repository.createOnce(input)
  }

  listAgenda(query: ReminderAgendaQuery) {
    return this.repository.listAgenda(query)
  }

  claimDue(now: string) {
    return this.repository.claimDue(now)
  }

  recoverMissed(now: string, policy: MissedReminderPolicy) {
    return this.repository.recoverMissed(now, policy)
  }

  getNextScheduled() {
    return this.repository.getNextScheduled()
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
}
