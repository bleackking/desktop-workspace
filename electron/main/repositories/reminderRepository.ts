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
  ReminderRule,
} from '../../../shared/reminders'
import type { MissedReminderPolicy } from '../../../shared/settings'

export interface DueReminder extends ReminderInstance {
  title: string
}

export class ReminderRepository {
  constructor(private readonly database: Database.Database) {}

  createOnce(input: CreateReminderInput): ReminderRule {
    const now = new Date().toISOString()
    const ruleId = randomUUID()
    const instanceId = randomUUID()
    const notificationKey = randomUUID()
    const create = this.database.transaction(() => {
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
        .run(
          instanceId,
          ruleId,
          input.itemId,
          input.scheduledAt,
          notificationKey,
          now,
          now,
        )
    })
    create()
    return this.getRule(ruleId) as ReminderRule
  }

  listAgenda(query: ReminderAgendaQuery): ReminderAgendaEntry[] {
    const rows = this.database
      .prepare(`
        SELECT reminder_instances.id, reminder_instances.item_id,
          reminder_instances.trigger_at, reminder_instances.status,
          items.title, items.content
        FROM reminder_instances
        INNER JOIN items ON items.id = reminder_instances.item_id
        WHERE (
          reminder_instances.trigger_at >= ? AND reminder_instances.trigger_at < ?
          AND reminder_instances.status IN ('scheduled', 'fired')
        ) OR reminder_instances.status = 'missed'
        ORDER BY reminder_instances.trigger_at ASC
        LIMIT 100
      `)
      .all(query.startAt, query.endAt) as Record<string, unknown>[]

    return rows.map((row) => ({
      id: String(row.id),
      itemId: String(row.item_id),
      title: String(row.title || row.content || '提醒事项'),
      triggerAt: String(row.trigger_at),
      status: row.status as ReminderInstanceStatus,
    }))
  }

  getNextScheduled(): ReminderInstance | null {
    const row = this.database
      .prepare(
        `SELECT * FROM reminder_instances WHERE status = 'scheduled' ORDER BY trigger_at ASC LIMIT 1`,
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
         WHERE r.status = 'scheduled' AND r.trigger_at <= ?`,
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
        `SELECT * FROM reminder_instances WHERE status = 'scheduled' AND trigger_at < ?`,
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

  handle(
    instanceId: string,
    status: Extract<ReminderInstanceStatus, 'completed' | 'dismissed'>,
  ) {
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
        .run(
          id,
          source.rule_id,
          source.item_id,
          triggerAt,
          instanceId,
          randomUUID(),
          now,
          now,
        )
    })
    snooze()
    return this.getInstance(id)
  }

  private getRule(id: string): ReminderRule | null {
    const row = this.database.prepare('SELECT * FROM reminder_rules WHERE id = ?').get(id)
    return row ? this.toRule(row as Record<string, unknown>) : null
  }

  private getInstance(id: string): ReminderInstance | null {
    const row = this.database
      .prepare('SELECT * FROM reminder_instances WHERE id = ?')
      .get(id)
    return row ? this.toInstance(row as Record<string, unknown>) : null
  }

  private toRule(row: Record<string, unknown>): ReminderRule {
    return {
      id: String(row.id),
      itemId: String(row.item_id),
      kind: row.kind as ReminderRule['kind'],
      timezone: String(row.timezone),
      scheduledAt: row.scheduled_at as string | null,
      recurrence: null,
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
