/**
 * 提醒数据访问层。
 * 实例状态更新使用条件更新，确保重复扫描或重启不会重复发送同一通知。
 */
import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import type {
  CreateReminderInput,
  ReminderAgendaEntry,
  ReminderAgendaQuery,
  ReminderInstance,
  ReminderInstanceStatus,
  RecurrenceRule,
  RecurringReminderAction,
  ReminderRule,
} from '@shared/reminders'
import type { MissedReminderPolicy } from '@shared/settings'
import { getNextRecurrenceAt } from '../reminders/recurrenceCalculator'

export interface DueReminder extends ReminderInstance {
  title: string
}

export interface ReminderCreationResult {
  reminder: ReminderRule
  replacedInstanceIds: string[]
}

export class ReminderRepository {
  constructor(private readonly database: Database.Database) {}

  createOnce(input: CreateReminderInput): ReminderCreationResult {
    const now = new Date().toISOString()
    const ruleId = randomUUID()
    const instanceId = randomUUID()
    const notificationKey = randomUUID()
    const create = this.database.transaction(() => {
      // 同一条目只保留最新的一次性提醒，重新设置时替换尚未处理的旧通知。
      const replacedInstances = this.database
        .prepare(
          `SELECT reminder_instances.id
           FROM reminder_instances
           INNER JOIN reminder_rules ON reminder_rules.id = reminder_instances.rule_id
           WHERE reminder_rules.item_id = ? AND reminder_rules.kind = 'once'
             AND reminder_rules.status <> 'cancelled'
             AND reminder_instances.status IN ('scheduled', 'fired', 'missed')`,
        )
        .all(input.itemId) as Array<{ id: string }>
      this.cancelOnceReminders(input.itemId, now)
      this.database
        .prepare(
          `INSERT INTO reminder_rules (id,item_id,kind,timezone,scheduled_at,status,source_text,next_trigger_at,created_at,updated_at) VALUES (?,?, 'once', ?, ?, 'active', ?, ?, ?, ?)`,
        )
        .run(
          ruleId,
          input.itemId,
          input.timezone,
          input.scheduledAt,
          input.sourceText ?? null,
          input.scheduledAt,
          now,
          now,
        )
      this.database
        .prepare(
          `INSERT INTO reminder_instances (id,rule_id,item_id,trigger_at,status,notification_key,created_at,updated_at) VALUES (?,?,?,?,'scheduled',?,?,?)`,
        )
        .run(instanceId, ruleId, input.itemId, input.scheduledAt, notificationKey, now, now)
      return replacedInstances.map((instance) => instance.id)
    })
    const replacedInstanceIds = create()
    return {
      reminder: this.requireRule(ruleId),
      replacedInstanceIds,
    }
  }

  createRecurring(input: CreateReminderInput & { recurrence: RecurrenceRule }): ReminderRule {
    const now = new Date()
    const nowIso = now.toISOString()
    const ruleId = randomUUID()
    const recurrence = { ...input.recurrence }
    const nextTriggerAt = getNextRecurrenceAt(
      recurrence,
      input.timezone,
      new Date(now.getTime() - 1),
    )
    if (!nextTriggerAt) throw new Error('无法计算周期提醒的下一次触发时间。')

    const create = this.database.transaction(() => {
      this.database
        .prepare(
          `INSERT INTO reminder_rules (
            id,item_id,kind,timezone,scheduled_at,recurrence_json,status,
            source_text,next_trigger_at,created_at,updated_at
          ) VALUES (?,?,'recurring',?,NULL,?,'active',?,?,?,?)`,
        )
        .run(
          ruleId,
          input.itemId,
          input.timezone,
          JSON.stringify(recurrence),
          input.sourceText ?? null,
          nextTriggerAt,
          nowIso,
          nowIso,
        )
      this.insertRecurringInstance(ruleId, input.itemId, nextTriggerAt, nowIso)
    })
    create()
    return this.requireRule(ruleId)
  }
  listAgenda(query: ReminderAgendaQuery): ReminderAgendaEntry[] {
    const rows = this.database
      .prepare(
        `
        SELECT reminder_instances.id, reminder_instances.rule_id, reminder_instances.item_id,
          reminder_instances.trigger_at, reminder_instances.status,
          reminder_rules.kind, items.title, items.content
        FROM reminder_instances
        INNER JOIN items ON items.id = reminder_instances.item_id
        INNER JOIN reminder_rules ON reminder_rules.id = reminder_instances.rule_id
        WHERE items.status = 'active' AND (
          (
            reminder_instances.trigger_at >= ? AND reminder_instances.trigger_at < ?
            AND reminder_instances.status IN ('scheduled', 'fired')
          ) OR reminder_instances.status = 'missed'
        )
        ORDER BY reminder_instances.trigger_at ASC
        LIMIT 100
      `,
      )
      .all(query.startAt, query.endAt) as Record<string, unknown>[]

    return rows.map((row) => ({
      id: String(row.id),
      ruleId: String(row.rule_id),
      itemId: String(row.item_id),
      title: String(row.title || row.content || '提醒事项'),
      triggerAt: String(row.trigger_at),
      status: row.status as ReminderInstanceStatus,
      recurring: row.kind === 'recurring',
    }))
  }

  /** 清理旧版本可能产生的重复一次性提醒，每个条目保留最后创建的一条。 */
  normalizeOnceReminders(nowIso: string) {
    const rules = this.database
      .prepare(
        `SELECT reminder_rules.id, reminder_rules.item_id
         FROM reminder_rules
         WHERE reminder_rules.kind = 'once' AND reminder_rules.status <> 'cancelled'
           AND EXISTS (
             SELECT 1 FROM reminder_instances
             WHERE reminder_instances.rule_id = reminder_rules.id
               AND reminder_instances.status IN ('scheduled', 'fired', 'missed')
           )
         ORDER BY reminder_rules.item_id, reminder_rules.created_at DESC,
           reminder_rules.id DESC`,
      )
      .all() as Array<{ id: string; item_id: string }>
    const retainedItemIds = new Set<string>()
    const obsoleteRuleIds: string[] = []
    for (const rule of rules) {
      if (retainedItemIds.has(rule.item_id)) obsoleteRuleIds.push(rule.id)
      else retainedItemIds.add(rule.item_id)
    }
    if (!obsoleteRuleIds.length) return

    const cancel = this.database.transaction(() => {
      const cancelRule = this.database.prepare(
        `UPDATE reminder_rules
         SET status = 'cancelled', next_trigger_at = NULL, updated_at = ?
         WHERE id = ?`,
      )
      const cancelInstances = this.database.prepare(
        `UPDATE reminder_instances
         SET status = 'cancelled', handled_at = ?, updated_at = ?
         WHERE rule_id = ? AND status IN ('scheduled', 'fired', 'missed')`,
      )
      for (const ruleId of obsoleteRuleIds) {
        cancelInstances.run(nowIso, nowIso, ruleId)
        cancelRule.run(nowIso, ruleId)
      }
    })
    cancel()
  }

  listRules(itemId: string): ReminderRule[] {
    const rows = this.database
      .prepare(
        `SELECT * FROM reminder_rules
         WHERE item_id = ? AND status <> 'cancelled'
         ORDER BY created_at DESC`,
      )
      .all(itemId) as Record<string, unknown>[]
    return rows.map((row) => this.toRule(row))
  }

  updateRecurring(ruleId: string, action: RecurringReminderAction): ReminderRule {
    const current = this.requireRule(ruleId)
    if (current.kind !== 'recurring' || !current.recurrence) {
      throw new Error('该提醒不是可管理的周期规则。')
    }
    if (current.status === 'cancelled' && action !== 'cancel') {
      throw new Error('已停止的周期提醒不能恢复。')
    }

    const now = new Date()
    const nowIso = now.toISOString()
    const update = this.database.transaction(() => {
      if (action === 'pause' || action === 'cancel') {
        const status = action === 'pause' ? 'paused' : 'cancelled'
        this.database
          .prepare(
            `UPDATE reminder_rules
             SET status = ?, next_trigger_at = NULL, updated_at = ?
             WHERE id = ?`,
          )
          .run(status, nowIso, ruleId)
        this.database
          .prepare(
            `UPDATE reminder_instances
             SET status = 'cancelled', handled_at = ?, updated_at = ?
             WHERE rule_id = ? AND status = 'scheduled'`,
          )
          .run(nowIso, nowIso, ruleId)
        return
      }

      const nextTriggerAt = getNextRecurrenceAt(current.recurrence, current.timezone, now)
      if (!nextTriggerAt) throw new Error('无法恢复该周期提醒。')
      this.database
        .prepare(
          `UPDATE reminder_rules
           SET status = 'active', next_trigger_at = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(nextTriggerAt, nowIso, ruleId)
      this.insertRecurringInstance(ruleId, current.itemId, nextTriggerAt, nowIso)
    })
    update()
    return this.requireRule(ruleId)
  }

  ensureRecurringSchedules(nowIso: string) {
    const now = new Date(nowIso)
    const rules = this.database
      .prepare(
        `SELECT reminder_rules.* FROM reminder_rules
         INNER JOIN items ON items.id = reminder_rules.item_id
         WHERE reminder_rules.kind = 'recurring' AND reminder_rules.status = 'active'
           AND items.status = 'active'`,
      )
      .all() as Record<string, unknown>[]

    for (const row of rules) {
      const rule = this.toRule(row)
      if (!rule.recurrence) continue
      const futureInstance = this.database
        .prepare(
          `SELECT 1 FROM reminder_instances
           WHERE rule_id = ? AND status = 'scheduled' AND trigger_at > ? LIMIT 1`,
        )
        .get(rule.id, nowIso)
      if (futureInstance) continue

      const nextTriggerAt = getNextRecurrenceAt(rule.recurrence, rule.timezone, now)
      if (!nextTriggerAt) continue
      this.insertRecurringInstance(rule.id, rule.itemId, nextTriggerAt, nowIso)
      this.database
        .prepare('UPDATE reminder_rules SET next_trigger_at = ?, updated_at = ? WHERE id = ?')
        .run(nextTriggerAt, nowIso, rule.id)
    }
  }
  getNextScheduled(): ReminderInstance | null {
    const row = this.database
      .prepare(
        `SELECT r.* FROM reminder_instances r
         INNER JOIN items i ON i.id = r.item_id
         WHERE r.status = 'scheduled' AND i.status = 'active'
         ORDER BY r.trigger_at ASC LIMIT 1`,
      )
      .get()
    return row ? this.toInstance(row as Record<string, unknown>) : null
  }

  claimDue(now: string): DueReminder[] {
    const rows = this.database
      .prepare(
        `SELECT r.*, i.title, i.content
         FROM reminder_instances r
         INNER JOIN items i ON i.id = r.item_id
         WHERE r.status = 'scheduled' AND r.trigger_at <= ? AND i.status = 'active'`,
      )
      .all(now) as Record<string, unknown>[]
    const claim = this.database.prepare(
      `UPDATE reminder_instances
       SET status = 'fired', fired_at = ?, updated_at = ?
       WHERE id = ? AND status = 'scheduled'`,
    )
    return rows.flatMap((row) => {
      const updated = claim.run(now, now, row.id)
      if (!updated.changes) return []
      const instance = this.toInstance(row)
      if (!instance.snoozedFromId) {
        this.scheduleNextRecurringInstance(instance.ruleId, instance.triggerAt, now)
      }
      return [
        {
          ...instance,
          status: 'fired' as const,
          firedAt: now,
          title: String(row.title || row.content || '提醒事项'),
        },
      ]
    })
  }

  recoverMissed(now: string, policy: MissedReminderPolicy): ReminderInstance[] {
    const rows = this.database
      .prepare(
        `SELECT r.* FROM reminder_instances r
         INNER JOIN items i ON i.id = r.item_id
         WHERE r.status = 'scheduled' AND r.trigger_at < ? AND i.status = 'active'`,
      )
      .all(now) as Record<string, unknown>[]
    const cutoff = Date.parse(now) - 24 * 60 * 60 * 1000
    const markMissed = this.database.prepare(
      `UPDATE reminder_instances
       SET status = 'missed', updated_at = ?
       WHERE id = ? AND status = 'scheduled'`,
    )
    const dismiss = this.database.prepare(
      `UPDATE reminder_instances
       SET status = 'dismissed', handled_at = ?, updated_at = ?
       WHERE id = ? AND status = 'scheduled'`,
    )
    const recover = this.database.transaction(() =>
      rows.flatMap((row) => {
        const shouldKeep =
          policy === 'all' ||
          (policy === 'last-24-hours' && Date.parse(String(row.trigger_at)) >= cutoff)
        if (!shouldKeep) {
          dismiss.run(now, now, row.id)
          return []
        }
        return markMissed.run(now, row.id).changes
          ? [{ ...this.toInstance(row), status: 'missed' as const }]
          : []
      }),
    )
    return recover()
  }

  /**
   * 条目从归档/删除恢复时调用：
   * 归档期间已过期的提醒直接作废（不补发），周期规则则排到下一次触发时间。
   */
  resumeItemReminders(itemId: string, nowIso: string) {
    const now = new Date(nowIso)
    const resume = this.database.transaction(() => {
      this.database
        .prepare(
          `UPDATE reminder_instances
           SET status = 'dismissed', handled_at = ?, updated_at = ?
           WHERE item_id = ? AND status = 'scheduled' AND trigger_at <= ?`,
        )
        .run(nowIso, nowIso, itemId, nowIso)

      const rules = this.database
        .prepare(
          `SELECT * FROM reminder_rules
           WHERE item_id = ? AND kind = 'recurring' AND status = 'active'`,
        )
        .all(itemId) as Record<string, unknown>[]
      for (const row of rules) {
        const rule = this.toRule(row)
        if (!rule.recurrence) continue
        const futureInstance = this.database
          .prepare(
            `SELECT 1 FROM reminder_instances
             WHERE rule_id = ? AND status = 'scheduled' AND trigger_at > ? LIMIT 1`,
          )
          .get(rule.id, nowIso)
        if (futureInstance) continue
        const nextTriggerAt = getNextRecurrenceAt(rule.recurrence, rule.timezone, now)
        if (!nextTriggerAt) continue
        this.insertRecurringInstance(rule.id, rule.itemId, nextTriggerAt, nowIso)
        this.database
          .prepare('UPDATE reminder_rules SET next_trigger_at = ?, updated_at = ? WHERE id = ?')
          .run(nextTriggerAt, nowIso, rule.id)
      }
    })
    resume()
  }

  handle(instanceId: string, status: Extract<ReminderInstanceStatus, 'completed' | 'dismissed'>) {
    const now = new Date().toISOString()
    this.database
      .prepare(
        `UPDATE reminder_instances
         SET status = ?, handled_at = ?, updated_at = ?
         WHERE id = ? AND status = 'fired'`,
      )
      .run(status, now, now, instanceId)
  }

  snooze(instanceId: string, durationMinutes: number): ReminderInstance | null {
    const source = this.database
      .prepare(`SELECT * FROM reminder_instances WHERE id = ? AND status = 'fired'`)
      .get(instanceId) as Record<string, unknown> | undefined
    if (!source) return null

    const now = new Date().toISOString()
    const triggerAt = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString()
    const id = randomUUID()
    const snooze = this.database.transaction(() => {
      this.database
        .prepare(
          `UPDATE reminder_instances
           SET status = 'snoozed', handled_at = ?, updated_at = ?
           WHERE id = ? AND status = 'fired'`,
        )
        .run(now, now, instanceId)
      this.database
        .prepare(
          `INSERT INTO reminder_instances (
            id,rule_id,item_id,trigger_at,status,snoozed_from_id,
            notification_key,created_at,updated_at
          ) VALUES (?,?,?,?,'scheduled',?,?,?,?)`,
        )
        .run(id, source.rule_id, source.item_id, triggerAt, instanceId, randomUUID(), now, now)
    })
    snooze()
    return this.getInstance(id)
  }

  private scheduleNextRecurringInstance(ruleId: string, afterTriggerAt: string, nowIso: string) {
    const rule = this.getRule(ruleId)
    if (rule?.kind !== 'recurring' || rule.status !== 'active' || !rule.recurrence) {
      return
    }
    const nextTriggerAt = getNextRecurrenceAt(
      rule.recurrence,
      rule.timezone,
      new Date(afterTriggerAt),
    )
    if (!nextTriggerAt) return
    this.insertRecurringInstance(rule.id, rule.itemId, nextTriggerAt, nowIso)
    this.database
      .prepare('UPDATE reminder_rules SET next_trigger_at = ?, updated_at = ? WHERE id = ?')
      .run(nextTriggerAt, nowIso, rule.id)
  }

  private insertRecurringInstance(
    ruleId: string,
    itemId: string,
    triggerAt: string,
    nowIso: string,
  ) {
    this.database
      .prepare(
        `INSERT INTO reminder_instances (
          id,rule_id,item_id,trigger_at,status,notification_key,created_at,updated_at
        ) VALUES (?,?,?,?,'scheduled',?,?,?)
        ON CONFLICT(notification_key) DO UPDATE SET
          status = 'scheduled',
          handled_at = NULL,
          updated_at = excluded.updated_at
        WHERE reminder_instances.status = 'cancelled'`,
      )
      .run(randomUUID(), ruleId, itemId, triggerAt, `${ruleId}:${triggerAt}`, nowIso, nowIso)
  }

  private cancelOnceReminders(itemId: string, nowIso: string) {
    this.database
      .prepare(
        `UPDATE reminder_instances
         SET status = 'cancelled', handled_at = ?, updated_at = ?
         WHERE rule_id IN (
           SELECT id FROM reminder_rules
           WHERE item_id = ? AND kind = 'once' AND status <> 'cancelled'
         ) AND status IN ('scheduled', 'fired', 'missed')`,
      )
      .run(nowIso, nowIso, itemId)
    this.database
      .prepare(
        `UPDATE reminder_rules
         SET status = 'cancelled', next_trigger_at = NULL, updated_at = ?
         WHERE item_id = ? AND kind = 'once' AND status <> 'cancelled'`,
      )
      .run(nowIso, itemId)
  }

  private requireRule(id: string): ReminderRule {
    const rule = this.getRule(id)
    if (!rule) throw new Error('提醒规则不存在。')
    return rule
  }
  private getRule(id: string): ReminderRule | null {
    const row = this.database.prepare('SELECT * FROM reminder_rules WHERE id = ?').get(id)
    return row ? this.toRule(row as Record<string, unknown>) : null
  }

  private getInstance(id: string): ReminderInstance | null {
    const row = this.database.prepare('SELECT * FROM reminder_instances WHERE id = ?').get(id)
    return row ? this.toInstance(row as Record<string, unknown>) : null
  }

  private toRule(row: Record<string, unknown>): ReminderRule {
    return {
      id: String(row.id),
      itemId: String(row.item_id),
      kind: row.kind as ReminderRule['kind'],
      timezone: String(row.timezone),
      scheduledAt: row.scheduled_at as string | null,
      recurrence: parseRecurrence(row.recurrence_json),
      status: row.status as ReminderRule['status'],
      sourceText: row.source_text as string | null,
      nextTriggerAt: row.next_trigger_at as string | null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }
  }

  private toInstance(row: Record<string, unknown>): ReminderInstance {
    return {
      id: String(row.id),
      ruleId: String(row.rule_id),
      itemId: String(row.item_id),
      triggerAt: String(row.trigger_at),
      status: row.status as ReminderInstanceStatus,
      notificationKey: String(row.notification_key),
      firedAt: row.fired_at as string | null,
      handledAt: row.handled_at as string | null,
      snoozedFromId: row.snoozed_from_id as string | null,
    }
  }
}

function parseRecurrence(value: unknown): RecurrenceRule | null {
  if (typeof value !== 'string' || !value) return null
  try {
    const parsed = JSON.parse(value) as RecurrenceRule
    if (
      !['daily', 'weekly', 'monthly'].includes(parsed.frequency) ||
      !Number.isInteger(parsed.interval) ||
      !parsed.startAt
    )
      return null
    return parsed
  } catch {
    return null
  }
}
