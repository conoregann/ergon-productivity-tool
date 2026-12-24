import { describe, expect, it } from 'vitest'
import {
  defaultPreferences,
  interval,
  localInput,
  overlaps,
  taskTimings,
  toInstant,
  visibleDates,
} from './scheduling'
import type { ScheduledSession } from './scheduling'

describe('timezone scheduling', () => {
  it('uses the selected timezone instead of the browser timezone', () => {
    expect(toInstant('2026-10-09T09:00', 'Europe/Dublin')).toBe(
      '2026-10-09T08:00:00.000Z',
    )
    expect(localInput('2026-10-09T08:00:00Z', 'Europe/Dublin')).toBe(
      '2026-10-09T09:00',
    )
    expect(toInstant('2026-01-09T09:00', 'Europe/Dublin')).toBe(
      '2026-01-09T09:00:00.000Z',
    )
    expect(toInstant('2026-10-09T09:00', 'Asia/Kathmandu')).toBe(
      '2026-10-09T03:15:00.000Z',
    )
  })
  it('rejects nonexistent and ambiguous DST times instead of silently shifting them', () => {
    expect(() => toInstant('2026-03-29T01:30', 'Europe/Dublin')).toThrow(
      'does not exist',
    )
    expect(() => toInstant('2026-10-25T01:30', 'Europe/Dublin')).toThrow(
      'occurs twice',
    )
    expect(() => toInstant('2026-02-30T09:00', 'UTC')).toThrow()
  })
  it('validates duration across DST and supports explicit UTC instants', () => {
    const result = interval(
      '2026-03-29T00:30',
      '2026-03-29T02:30',
      'Europe/Dublin',
    )
    expect(Date.parse(result.ends_at) - Date.parse(result.starts_at)).toBe(
      3600000,
    )
    expect(
      interval('2026-10-09T09:00:00Z', '2026-10-09T10:00:00Z').starts_at,
    ).toBe('2026-10-09T09:00:00.000Z')
    expect(() => interval('2026-10-09T09:00', '2026-10-09T09:00')).toThrow(
      'after',
    )
  })
  it('warns about actual overlaps, allowing adjacent intervals', () => {
    const a = interval('2026-10-09T09:00', '2026-10-09T10:00')
    expect(overlaps(a, interval('2026-10-09T09:30', '2026-10-09T10:30'))).toBe(
      true,
    )
    expect(overlaps(a, interval('2026-10-09T10:00', '2026-10-09T11:00'))).toBe(
      false,
    )
  })
  it('uses stored week starts and view, including year boundaries', () => {
    expect(visibleDates('2026-01-01', defaultPreferences)[0]).toBe('2025-12-29')
    expect(
      visibleDates('2026-01-01', {
        ...defaultPreferences,
        week_starts_on: 0,
      })[0],
    ).toBe('2025-12-28')
    expect(
      visibleDates('2026-01-01', {
        ...defaultPreferences,
        calendar_view: 'day',
      }),
    ).toEqual(['2026-01-01'])
  })
})

describe('task timings', () => {
  const session = (card_id: string, starts_at: string, ends_at: string) =>
    ({ card_id, starts_at, ends_at }) as ScheduledSession
  const now = Date.parse('2026-10-14T10:20:00Z')
  it('prefers the current session, then the next one, and ignores past work', () => {
    const timings = taskTimings(
      [
        session('a', '2026-10-15T09:00:00Z', '2026-10-15T10:00:00Z'),
        session('a', '2026-10-14T10:00:00Z', '2026-10-14T11:30:00Z'),
        session('b', '2026-10-16T09:00:00Z', '2026-10-16T10:00:00Z'),
        session('b', '2026-10-14T14:00:00Z', '2026-10-14T15:00:00Z'),
        session('c', '2026-10-14T09:00:00Z', '2026-10-14T10:20:00Z'),
      ],
      now,
    )
    expect(timings.get('a')?.state).toBe('now')
    expect(timings.get('b')).toEqual({
      state: 'planned',
      starts_at: '2026-10-14T14:00:00Z',
    })
    expect(timings.has('c')).toBe(false)
  })
})
