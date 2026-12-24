import { describe, expect, it } from 'vitest'
import {
  formatLength,
  freeGaps,
  freeMinutes,
  freeStart,
  parseTask,
} from './length'
import type { ScheduledSession } from './scheduling'

const session = (start: string, end: string) =>
  ({
    starts_at: `2026-10-14T${start}:00Z`,
    ends_at: `2026-10-14T${end}:00Z`,
  }) as ScheduledSession
const now = Date.parse('2026-10-14T10:20:00Z')
const iso = (value: number | null) =>
  value === null ? null : new Date(value).toISOString().slice(11, 16)

it('formats lengths', () => {
  expect([15, 60, 90, 0].map(formatLength)).toEqual([
    '15m',
    '1h',
    '1h 30m',
    '0m',
  ])
})

describe('reading a length from a title', () => {
  it.each([
    ['Call the printer 30m', 'Call the printer', 30],
    ['Draft proposal 2h', 'Draft proposal', 120],
    ['Draft proposal 1.5h', 'Draft proposal', 90],
    ['Draft proposal 1h 30m', 'Draft proposal', 90],
    ['Stretch 20 min', 'Stretch', 15],
    ['Workshop 12h', 'Workshop', 480],
    ['Plan Q4', 'Plan Q4', 60],
    ['Buy 3 lamps', 'Buy 3 lamps', 60],
    ['30m', '30m', 60],
    ['Room 5', 'Room 5', 60],
  ])('%s', (text, title, minutes) => {
    expect(parseTask(text)).toEqual({ title, minutes })
  })
})

describe('free time', () => {
  it('counts what is left of the working day, once for overlaps', () => {
    const sessions = [
      session('10:00', '11:30'),
      session('14:00', '15:00'),
      session('14:30', '15:30'),
    ]
    expect(freeMinutes(sessions, '2026-10-14', 'UTC', now)).toBe(300)
    expect(freeMinutes([], '2026-10-15', 'UTC', now)).toBe(600)
    expect(
      freeMinutes([], '2026-10-14', 'UTC', Date.parse('2026-10-14T18:00:00Z')),
    ).toBeNull()
  })
  it('lists the gaps that can still hold a task', () => {
    const gaps = freeGaps(
      [
        session('09:00', '10:25'),
        session('11:00', '14:00'),
        session('14:10', '15:00'),
      ],
      '2026-10-14',
      'UTC',
      now,
    )
    expect(gaps.map((gap) => [iso(gap.start), iso(gap.end)])).toEqual([
      ['10:30', '11:00'],
      ['15:00', '18:00'],
    ])
  })
  it('uses the saved timezone', () => {
    expect(freeMinutes([], '2026-10-14', 'Europe/Dublin', now)).toBe(400)
  })
})

describe('finding a slot', () => {
  const busy = [session('10:00', '11:30'), session('14:00', '15:00')]
  it('takes the first gap that fits', () => {
    expect(iso(freeStart(busy, 120, 'UTC', now))).toBe('11:30')
    expect(iso(freeStart(busy, 180, 'UTC', now))).toBe('15:00')
    expect(freeStart(busy, 240, 'UTC', now)).toBeNull()
  })
  it('moves a dropped task to the nearest free time, never the past', () => {
    expect(iso(freeStart(busy, 60, 'UTC', now, 12 * 60 + 15))).toBe('12:15')
    expect(iso(freeStart(busy, 60, 'UTC', now, 13 * 60 + 45))).toBe('13:00')
    expect(iso(freeStart([], 60, 'UTC', now, 8 * 60))).toBe('10:30')
    expect(iso(freeStart(busy, 60, 'UTC', now, 19 * 60))).toBe('19:00')
  })
})
