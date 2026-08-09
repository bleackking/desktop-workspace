/**
 * 中文提醒解析回归样例。
 * 所有用例注入固定时间与时区，禁止读取真实系统时间。
 */
import { describe, expect, it } from 'vitest'
import { parseChineseReminder } from './chineseReminderParser'

const FIXED_NOW = new Date('2026-07-21T01:00:00.000Z')
const TIMEZONE = 'Asia/Shanghai'

describe('parseChineseReminder', () => {
  it('解析明确的相对日期和下午时间', () => {
    const result = parseChineseReminder('明天下午三点提醒我开会', FIXED_NOW, TIMEZONE)

    expect(result).toMatchObject({
      matched: true,
      title: '开会',
      scheduledAt: '2026-07-22T07:00:00.000Z',
      confidence: 'high',
    })
  })

  it('为未指定时段的三点返回两个候选', () => {
    const result = parseChineseReminder('三点提醒我开会', FIXED_NOW, TIMEZONE)

    expect(result.scheduledAt).toBeUndefined()
    expect(result.confidence).toBe('low')
    expect(result.alternatives).toHaveLength(2)
    expect(result.alternatives.map((item) => item.label)).toEqual(['上午 3:00', '下午 3:00'])
  })

  it('未指定时段的候选时间继承相对日期', () => {
    const result = parseChineseReminder('明天3点提醒我开会', FIXED_NOW, TIMEZONE)

    expect(result.scheduledAt).toBeUndefined()
    expect(result.alternatives).toEqual([
      { label: '上午 3:00', scheduledAt: '2026-07-21T19:00:00.000Z' },
      { label: '下午 3:00', scheduledAt: '2026-07-22T07:00:00.000Z' },
    ])
  })

  it('解析相对分钟并清理提醒意图词', () => {
    const result = parseChineseReminder('30分钟后提醒我喝水', FIXED_NOW, TIMEZONE)

    expect(result.title).toBe('喝水')
    expect(result.scheduledAt).toBe('2026-07-21T01:30:00.000Z')
    expect(result.confidence).toBe('high')
  })

  it('拒绝把无效日期作为可创建时间', () => {
    const result = parseChineseReminder('2月30日上午九点提醒我提交材料', FIXED_NOW, TIMEZONE)

    expect(result.scheduledAt).toBeUndefined()
    expect(result.warnings).toContain('日期无效，请修改后再创建提醒。')
  })

  it('解析每日固定时间的重复提醒', () => {
    const result = parseChineseReminder('每天上午九点提醒我站会', FIXED_NOW, TIMEZONE)

    expect(result.recurrence).toMatchObject({
      frequency: 'daily',
      hour: 9,
      minute: 0,
    })
  })

  it('解析每周多个星期的重复提醒', () => {
    const result = parseChineseReminder('每周一、周三上午十点提醒我同步进度', FIXED_NOW, TIMEZONE)

    expect(result.recurrence).toMatchObject({
      frequency: 'weekly',
      byWeekday: [1, 3],
      hour: 10,
    })
  })

  it('解析每月最后一天的重复提醒', () => {
    const result = parseChineseReminder('每月最后一天晚上八点提醒我月结', FIXED_NOW, TIMEZONE)

    expect(result.recurrence).toMatchObject({
      frequency: 'monthly',
      isLastDayOfMonth: true,
      hour: 20,
    })
  })
})
