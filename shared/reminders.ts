/**
 * 提醒领域共享模型。
 * 解析结果只是候选草稿，必须经过用户确认后才能创建 ReminderRule。
 */
import type { ReminderSoundVoice } from './settings'

export type ReminderRuleKind = 'once' | 'recurring'
export type ReminderRuleStatus = 'active' | 'paused' | 'cancelled' | 'completed'
export type ReminderInstanceStatus =
  'scheduled' | 'fired' | 'completed' | 'dismissed' | 'snoozed' | 'cancelled' | 'missed'
export type ReminderConfidence = 'high' | 'medium' | 'low'

export interface ReminderAlertPayload {
  instanceId: string
  itemId: string

  title: string
  notificationSound: boolean
  notificationSoundVoice: ReminderSoundVoice
}

export interface RecurrenceRule {
  frequency: 'daily' | 'weekly' | 'monthly'
  interval: number
  byWeekday?: number[]
  byMonthDay?: number[]
  isLastDayOfMonth?: boolean
  hour: number
  minute: number
  startAt: string
}

export interface ReminderParseAlternative {
  label: string
  scheduledAt: string
}
export interface ReminderParseResult {
  matched: boolean
  title: string
  scheduledAt?: string
  timezone: string
  recurrence?: RecurrenceRule
  confidence: ReminderConfidence
  matchedText: string[]
  warnings: string[]
  alternatives: ReminderParseAlternative[]
}

export interface ReminderRule {
  id: string
  itemId: string
  kind: ReminderRuleKind
  timezone: string
  scheduledAt: string | null
  recurrence: RecurrenceRule | null
  status: ReminderRuleStatus
  sourceText: string | null
  nextTriggerAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ReminderAgendaEntry {
  id: string
  ruleId: string
  itemId: string
  title: string
  triggerAt: string
  status: ReminderInstanceStatus
  recurring: boolean
}

export interface ReminderInstance {
  id: string
  ruleId: string
  itemId: string
  triggerAt: string
  status: ReminderInstanceStatus
  notificationKey: string
  firedAt: string | null
  handledAt: string | null
  snoozedFromId: string | null
}

export interface ReminderAgendaQuery {
  startAt: string
  endAt: string
}
export interface ParseReminderInput {
  text: string
  timezone: string
}
export interface CreateReminderInput {
  itemId: string
  scheduledAt: string
  timezone: string
  sourceText?: string
  title?: string
  recurrence?: RecurrenceRule
}

export type RecurringReminderAction = 'pause' | 'resume' | 'cancel'
