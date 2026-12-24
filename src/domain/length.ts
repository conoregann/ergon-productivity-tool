import { localDateTime, sessionsOnDate, toInstant } from './scheduling.js'
import type { ScheduledSession } from './scheduling.js'

export const defaultLength = 60
export const lengthOptions = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480]
/** Free time is counted within these hours, in minutes after midnight. */
const workday = { start: 8 * 60, end: 18 * 60 }
const step = 15 * 60_000

export function formatLength(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return (
    [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ') || '0m'
  )
}

/** Reads a length from the end of a title: "Call the printer 30m". */
export function parseTask(text: string) {
  const match =
    /^(.*?\S)\s+(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*m(?:in(?:ute)?s?)?)?$/i.exec(
      text.trim(),
    )
  if (!match || (!match[2] && !match[3]))
    return { title: text.trim(), minutes: defaultLength }
  const minutes = Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0)
  return {
    title: match[1]!,
    minutes: Math.min(480, Math.max(15, Math.round(minutes / 15) * 15)),
  }
}

type Interval = Pick<ScheduledSession, 'starts_at' | 'ends_at'>
const at = (date: string, minutes: number, timezone: string) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return Date.parse(
    toInstant(
      `${date}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
      timezone,
    ),
  )
}

export type Gap = { start: number; end: number }

/** Unplanned stretches of the working day after `from`; null once it ends. */
function freeIntervals(
  sessions: ScheduledSession[],
  date: string,
  timezone: string,
  from: number,
): Gap[] | null {
  const end = at(date, workday.end, timezone)
  let start = Math.max(from, at(date, workday.start, timezone))
  if (start >= end) return null
  const gaps: Gap[] = []
  for (const session of sessionsOnDate(sessions, date, timezone).sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  )) {
    const until = Math.min(end, Date.parse(session.starts_at))
    if (until > start) gaps.push({ start, end: until })
    start = Math.max(start, Date.parse(session.ends_at))
  }
  if (end > start) gaps.push({ start, end })
  return gaps
}

/** Unplanned minutes left in the working day, or null once it has ended. */
export function freeMinutes(
  sessions: ScheduledSession[],
  date: string,
  timezone: string,
  now: number,
) {
  const gaps = freeIntervals(sessions, date, timezone, now)
  return (
    gaps &&
    Math.floor(
      gaps.reduce((total, gap) => total + gap.end - gap.start, 0) / 60_000,
    )
  )
}

/** Gaps still long enough to hold a task, starting on a quarter hour. */
export function freeGaps(
  sessions: ScheduledSession[],
  date: string,
  timezone: string,
  now: number,
) {
  const from = Math.ceil(now / step) * step
  return (freeIntervals(sessions, date, timezone, from) ?? []).filter(
    (gap) => gap.end - gap.start >= step,
  )
}

/**
 * The free start today closest to `wanted`, or the first one in working hours
 * when no time is given. Null when the task does not fit.
 */
export function freeStart(
  sessions: Interval[],
  minutes: number,
  timezone: string,
  now: number,
  wanted?: number,
) {
  const today = localDateTime(new Date(now).toISOString(), timezone).slice(
    0,
    10,
  )
  const first = Math.ceil(now / step) * step
  const [from, to] =
    wanted === undefined
      ? [
          Math.max(first, at(today, workday.start, timezone)),
          at(today, workday.end, timezone),
        ]
      : [first, at(today, 24 * 60 - 15, timezone) + step]
  const target = wanted === undefined ? from : at(today, wanted, timezone)
  const length = minutes * 60_000
  let best: number | null = null
  for (let start = from; start + length <= to; start += step) {
    if (
      sessions.some(
        (session) =>
          Date.parse(session.starts_at) < start + length &&
          start < Date.parse(session.ends_at),
      )
    )
      continue
    if (best === null || Math.abs(start - target) < Math.abs(best - target))
      best = start
  }
  return best
}
