/**
 * 周期提醒下一次触发时间计算。
 * 计算过程在规则时区内进行，最后统一转换为 UTC ISO 时间。
 */
import {
  addDays,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  endOfMonth,
  isSameDay,
  startOfDay,
} from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import type { RecurrenceRule } from '../../../shared/reminders'

const MAX_LOOKAHEAD_DAYS = 366 * 12

export function getNextRecurrenceAt(
  rule: RecurrenceRule,
  timezone: string,
  after: Date,
): string | null {
  const localAfter = toZonedTime(after, timezone)
  const localStart = toZonedTime(new Date(rule.startAt), timezone)
  const searchStart = startOfDay(localAfter)

  for (let offset = 0; offset <= MAX_LOOKAHEAD_DAYS; offset += 1) {
    const localDate = addDays(searchStart, offset)
    if (!matchesRecurrenceDate(rule, localStart, localDate)) continue

    const candidate = fromZonedTime(
      new Date(
        localDate.getFullYear(),
        localDate.getMonth(),
        localDate.getDate(),
        rule.hour,
        rule.minute,
      ),
      timezone,
    )
    if (
      candidate.getTime() > after.getTime() &&
      candidate.getTime() >= new Date(rule.startAt).getTime()
    ) {
      return candidate.toISOString()
    }
  }

  return null
}

function matchesRecurrenceDate(rule: RecurrenceRule, localStart: Date, localDate: Date) {
  const interval = Math.max(1, rule.interval)

  if (rule.frequency === 'daily') {
    const elapsedDays = differenceInCalendarDays(localDate, startOfDay(localStart))
    return elapsedDays >= 0 && elapsedDays % interval === 0
  }

  if (rule.frequency === 'weekly') {
    const elapsedWeeks = differenceInCalendarWeeks(localDate, localStart, {
      weekStartsOn: 1,
    })
    const weekdays = rule.byWeekday?.length ? rule.byWeekday : [localStart.getDay()]
    return (
      elapsedWeeks >= 0 && elapsedWeeks % interval === 0 && weekdays.includes(localDate.getDay())
    )
  }

  const elapsedMonths = differenceInCalendarMonths(localDate, localStart)
  if (elapsedMonths < 0 || elapsedMonths % interval !== 0) return false
  if (rule.isLastDayOfMonth) return isSameDay(localDate, endOfMonth(localDate))

  const monthDays = rule.byMonthDay?.length ? rule.byMonthDay : [localStart.getDate()]
  // 不存在指定日期的月份会自然跳过，例如 2 月不会触发每月 31 日。
  return monthDays.includes(localDate.getDate())
}
