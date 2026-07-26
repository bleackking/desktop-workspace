/**
 * 周期提醒计算回归样例。
 * 使用固定时区验证每日、每周、月末及不存在日期的跳过规则。
 */
import { describe, expect, it } from 'vitest'
import type { RecurrenceRule } from '../../../shared/reminders'
import { getNextRecurrenceAt } from './recurrenceCalculator'

const TIMEZONE = 'Asia/Shanghai'

function createRule(input: Partial<RecurrenceRule>): RecurrenceRule {
  return {
    frequency: 'daily',
    interval: 1,
    hour: 9,
    minute: 0,
    startAt: '2026-01-01T01:00:00.000Z',
    ...input,
  }
}

describe('getNextRecurrenceAt', () => {
  it('每日提醒在当前实例后安排下一天', () => {
    const result = getNextRecurrenceAt(
      createRule({}),
      TIMEZONE,
      new Date('2026-01-01T01:00:00.000Z'),
    )

    expect(result).toBe('2026-01-02T01:00:00.000Z')
  })

  it('每周提醒只在选定星期触发', () => {
    const result = getNextRecurrenceAt(
      createRule({
        frequency: 'weekly',
        byWeekday: [1, 3],
        startAt: '2026-01-05T01:00:00.000Z',
      }),
      TIMEZONE,
      new Date('2026-01-06T01:00:00.000Z'),
    )

    expect(result).toBe('2026-01-07T01:00:00.000Z')
  })

  it('每月 31 日会跳过不存在该日期的月份', () => {
    const result = getNextRecurrenceAt(
      createRule({
        frequency: 'monthly',
        byMonthDay: [31],
        startAt: '2026-01-31T01:00:00.000Z',
      }),
      TIMEZONE,
      new Date('2026-01-31T01:00:00.000Z'),
    )

    expect(result).toBe('2026-03-31T01:00:00.000Z')
  })

  it('每月最后一天会适配不同月份长度', () => {
    const result = getNextRecurrenceAt(
      createRule({
        frequency: 'monthly',
        isLastDayOfMonth: true,
        startAt: '2026-02-28T12:00:00.000Z',
        hour: 20,
      }),
      TIMEZONE,
      new Date('2026-02-27T12:00:00.000Z'),
    )

    expect(result).toBe('2026-02-28T12:00:00.000Z')
  })
})
