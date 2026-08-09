/**
 * 本地中文提醒解析器。
 * 解析结果仅为候选，不读取系统时间、数据库或 UI，调用方必须注入基准时间与时区。
 */
import { addDays, addMinutes, isValid } from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import type {
  ReminderParseAlternative,
  ReminderParseResult,
  RecurrenceRule,
} from '@shared/reminders'
import { getNextRecurrenceAt } from './recurrenceCalculator'

const WEEKDAY_MAP: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 0,
  天: 0,
}
const NUMBER_MAP: Record<string, number> = {
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
}

function parseNumberToken(value: string | undefined): number {
  if (!value) return 0
  if (/^\d+$/.test(value)) return Number(value)
  if (NUMBER_MAP[value] !== undefined) return NUMBER_MAP[value]

  // “十、十二、二十三”按十位和个位拆分，覆盖时间表达需要的 0～59。
  const parts = value.split('十')
  if (parts.length !== 2) return Number.NaN
  const tens = parts[0] ? NUMBER_MAP[parts[0]] : 1
  const units = parts[1] ? NUMBER_MAP[parts[1]] : 0
  if (tens === undefined || units === undefined) return Number.NaN
  return tens * 10 + units
}

export function parseChineseReminder(
  text: string,
  now: Date,
  timezone: string,
): ReminderParseResult {
  const normalized = text.replace(/[：]/g, ':').replace(/\s+/g, ' ').trim()
  const matchedText: string[] = []
  const warnings: string[] = []
  const alternatives: ReminderParseAlternative[] = []
  const localNow = toZonedTime(now, timezone)
  const relative = parseRelativeDuration(normalized)
  const intentMatched = /(提醒我|提醒一下|记得|别忘了|到时候叫我)/.test(normalized)
  const recurrence = parseRecurrence(normalized, localNow, timezone)
  const dateResult = relative ? undefined : parseDate(normalized, localNow, timezone, warnings)
  const candidateDate = dateResult?.date ?? localNow
  const timeResult = relative
    ? undefined
    : parseTime(normalized, candidateDate, timezone, alternatives)

  if (relative) {
    matchedText.push(relative.matched)
    const scheduledAt = addMinutes(now, relative.minutes).toISOString()
    const title = extractTitle(normalized, [relative.matched])
    return buildResult(
      true,
      title,
      timezone,
      scheduledAt,
      undefined,
      'high',
      matchedText,
      warnings,
      alternatives,
    )
  }

  if (dateResult?.matched) matchedText.push(dateResult.matched)
  if (timeResult?.matched) matchedText.push(timeResult.matched)
  if (recurrence?.matched) matchedText.push(recurrence.matched)
  if (intentMatched)
    matchedText.push(normalized.match(/提醒我|提醒一下|记得|别忘了|到时候叫我/)?.[0] ?? '')

  const hasTemporalExpression = Boolean(dateResult || timeResult || recurrence)
  if (!hasTemporalExpression)
    return buildResult(false, normalized, timezone, undefined, undefined, 'low', [], [], [])

  const title = extractTitle(normalized, matchedText)
  if (!timeResult && !recurrence) warnings.push('未识别具体时间，请在确认面板中选择时间。')
  if (dateResult?.invalid) warnings.push('日期无效，请修改后再创建提醒。')

  let scheduledAt: string | undefined
  if (
    dateResult?.date &&
    timeResult?.time &&
    !timeResult.ambiguous &&
    !dateResult.invalid
  ) {
    scheduledAt = toUtc(dateResult.date, timeResult.time.hour, timeResult.time.minute, timezone)
    if (new Date(scheduledAt).getTime() <= now.getTime())
      warnings.push('解析结果已在过去，请确认日期和时间。')
  } else if (!dateResult?.date && timeResult?.time && !timeResult.ambiguous) {
    const candidate = new Date(
      localNow.getFullYear(),
      localNow.getMonth(),
      localNow.getDate(),
      timeResult.time.hour,
      timeResult.time.minute,
    )
    const next = candidate.getTime() <= localNow.getTime() ? addDays(candidate, 1) : candidate
    if (next !== candidate) warnings.push('今天该时间已过，已选择明天。')
    scheduledAt = toUtc(next, next.getHours(), next.getMinutes(), timezone)
  }

  if (recurrence?.rule) {
    const nextTriggerAt = getNextRecurrenceAt(
      recurrence.rule,
      timezone,
      new Date(now.getTime() - 1),
    )
    if (nextTriggerAt) recurrence.rule.startAt = nextTriggerAt
    scheduledAt = nextTriggerAt ?? recurrence.rule.startAt
    return buildResult(
      true,
      title,
      timezone,
      scheduledAt,
      recurrence.rule,
      warnings.length ? 'medium' : 'high',
      matchedText,
      warnings,
      alternatives,
    )
  }
  if (timeResult?.ambiguous) warnings.push('未指定上午或下午，请选择候选时间。')
  const confidence =
    alternatives.length || warnings.length ? 'low' : scheduledAt ? 'high' : 'medium'
  return buildResult(
    true,
    title,
    timezone,
    scheduledAt,
    undefined,
    confidence,
    matchedText,
    warnings,
    alternatives,
  )
}

function parseRelativeDuration(text: string) {
  if (/半小时后/.test(text)) return { minutes: 30, matched: '半小时后' }
  if (/一刻钟后/.test(text)) return { minutes: 15, matched: '一刻钟后' }
  const match = text.match(/(\d+|[一二两三四五六七八九十])\s*(分钟|小时|天)后/)
  if (!match) return undefined
  const amount = /^\d+$/.test(match[1]) ? Number(match[1]) : NUMBER_MAP[match[1]]
  const multiplier = match[2] === '分钟' ? 1 : match[2] === '小时' ? 60 : 1440
  return { minutes: amount * multiplier, matched: match[0] }
}

function parseDate(text: string, now: Date, timezone: string, warnings: string[]) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const day = now.getDate()
  const relative = text.match(/大后天|后天|明天|今天/)
  if (relative) {
    const offset =
      relative[0] === '今天' ? 0 : relative[0] === '明天' ? 1 : relative[0] === '后天' ? 2 : 3
    return {
      date: addDays(new Date(year, month, day), offset),
      matched: relative[0],
      invalid: false,
    }
  }
  const absolute = text.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/)
  if (absolute) {
    const target = new Date(
      Number(absolute[1] ?? year),
      Number(absolute[2]) - 1,
      Number(absolute[3]),
    )
    const invalid =
      !isValid(target) ||
      target.getMonth() !== Number(absolute[2]) - 1 ||
      target.getDate() !== Number(absolute[3])
    if (!absolute[1] && target.getTime() < new Date(year, month, day).getTime()) {
      target.setFullYear(year + 1)
      warnings.push('日期已过，已选择下一年。')
    }
    return { date: target, matched: absolute[0], invalid }
  }
  const weekday = text.match(/(下周|本周|这周|星期|周)([一二三四五六日天])/)
  if (weekday) {
    const targetDay = WEEKDAY_MAP[weekday[2]]
    const currentDay = now.getDay()
    let offset = (targetDay - currentDay + 7) % 7
    if (weekday[1] === '下周') offset += 7
    if ((weekday[1] === '本周' || weekday[1] === '这周') && offset === 0)
      warnings.push('该日期可能指今天，请结合时间确认。')
    return {
      date: addDays(new Date(year, month, day), offset),
      matched: weekday[0],
      invalid: false,
    }
  }
  return undefined
}

function parseTime(
  text: string,
  candidateDate: Date,
  timezone: string,
  alternatives: ReminderParseAlternative[],
) {
  const match = text.match(
    /(早上|早晨|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2}|[一二两三四五六七八九十]{1,3})(?:点|:)(?:(半|一刻|三刻)|(\d{1,2}|[一二两三四五六七八九十]{1,3}))?(?:分)?/,
  )
  if (!match) return undefined
  const period = match[1]
  let hour = parseNumberToken(match[2])
  const minute =
    match[3] === '半'
      ? 30
      : match[3] === '一刻'
        ? 15
        : match[3] === '三刻'
          ? 45
          : parseNumberToken(match[4])
  if (hour > 23 || minute > 59)
    return { matched: match[0], time: { hour, minute }, ambiguous: false }
  if (!period && hour <= 12) {
    const targetDate = new Date(
      candidateDate.getFullYear(),
      candidateDate.getMonth(),
      candidateDate.getDate(),
    )
    alternatives.push({
      label: `上午 ${hour}:${String(minute).padStart(2, '0')}`,
      scheduledAt: toUtc(targetDate, hour % 12, minute, timezone),
    })
    alternatives.push({
      label: `下午 ${hour}:${String(minute).padStart(2, '0')}`,
      scheduledAt: toUtc(targetDate, hour === 12 ? 12 : hour + 12, minute, timezone),
    })
    return { matched: match[0], time: { hour, minute }, ambiguous: true }
  }
  if (period === '下午' || period === '晚上') hour = hour === 12 ? 12 : hour + 12
  if (period === '中午' && hour < 11) hour += 12
  return { matched: match[0], time: { hour, minute }, ambiguous: false }
}

function parseRecurrence(
  text: string,
  now: Date,
  timezone: string,
): { matched: string; rule: RecurrenceRule } | undefined {
  const time = parseTime(text, now, timezone, [])?.time ?? { hour: 9, minute: 0 }
  const startAt = toUtc(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    time.hour,
    time.minute,
    timezone,
  )
  if (/每天/.test(text))
    return {
      matched: '每天',
      rule: { frequency: 'daily', interval: 1, hour: time.hour, minute: time.minute, startAt },
    }
  if (/每个工作日/.test(text))
    return {
      matched: '每个工作日',
      rule: {
        frequency: 'weekly',
        interval: 1,
        byWeekday: [1, 2, 3, 4, 5],
        hour: time.hour,
        minute: time.minute,
        startAt,
      },
    }
  const weekly = text.match(/每周((?:周?[一二三四五六日天][、和]?)+)/)
  if (weekly)
    return {
      matched: weekly[0],
      rule: {
        frequency: 'weekly',
        interval: 1,
        byWeekday: [...weekly[1]]
          .filter((value) => WEEKDAY_MAP[value] !== undefined)
          .map((value) => WEEKDAY_MAP[value]),
        hour: time.hour,
        minute: time.minute,
        startAt,
      },
    }
  if (/每月最后一天/.test(text))
    return {
      matched: '每月最后一天',
      rule: {
        frequency: 'monthly',
        interval: 1,
        isLastDayOfMonth: true,
        hour: time.hour,
        minute: time.minute,
        startAt,
      },
    }
  const monthly = text.match(/每月(0?[1-9]|[12]\d|3[01])号/)
  if (monthly)
    return {
      matched: monthly[0],
      rule: {
        frequency: 'monthly',
        interval: 1,
        byMonthDay: [Number(monthly[1])],
        hour: time.hour,
        minute: time.minute,
        startAt,
      },
    }
  return undefined
}

function extractTitle(text: string, matchedText: string[]) {
  const removable = [...matchedText, '提醒我', '提醒一下', '记得', '别忘了', '到时候叫我'].filter(
    Boolean,
  )
  removable.sort((left, right) => right.length - left.length)
  const title = removable
    .reduce((value, part) => value.replace(part, ''), text)
    .replace(/[，。,.！!]/g, '')
    .trim()
  return title || text
}

function toUtc(date: Date, hour: number, minute: number, timezone: string) {
  return fromZonedTime(
    new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute),
    timezone,
  ).toISOString()
}

function buildResult(
  matched: boolean,
  title: string,
  timezone: string,
  scheduledAt: string | undefined,
  recurrence: RecurrenceRule | undefined,
  confidence: ReminderParseResult['confidence'],
  matchedText: string[],
  warnings: string[],
  alternatives: ReminderParseAlternative[],
): ReminderParseResult {
  return {
    matched,
    title,
    scheduledAt,
    timezone,
    recurrence,
    confidence,
    matchedText: matchedText.filter(Boolean),
    warnings,
    alternatives,
  }
}
