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

/** Unplanned minutes left in the working day, or null once it has ended. */
export function freeMinutes(
  sessions: ScheduledSession[],
  date: string,
  timezone: string,
  now: number,
) {
  const end = at(date, workday.end, timezone)
  let from = Math.max(now, at(date, workday.start, timezone))
  if (from >= end) return null
  let free = 0
  for (const session of sessionsOnDate(sessions, date, timezone).sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  )) {
    free += Math.max(0, Math.min(end, Date.parse(session.starts_at)) - from)
    from = Math.max(from, Date.parse(session.ends_at))
    if (from >= end) break
  }
  free += Math.max(0, end - from)
  return Math.floor(free / 60_000)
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
