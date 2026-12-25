import { expect, it } from 'vitest'
import { demoWorkspace } from './demo'
import { validateWorkspaceExport } from './portability'
import { overlaps } from './scheduling'

it.each([
  ['2026-12-25T15:07:00Z', 'Europe/Dublin'],
  ['2026-12-31T23:59:00Z', 'UTC'],
  ['2026-03-28T00:01:00Z', 'America/New_York'],
  ['2026-10-24T23:30:00Z', 'Europe/Dublin'],
  ['2026-06-01T18:20:00Z', 'Asia/Kathmandu'],
])('builds a valid plan with a current task at %s in %s', (time, timezone) => {
  const now = Date.parse(time)
  const data = validateWorkspaceExport(demoWorkspace(now, timezone))
  const sessions = data.scheduled_sessions
  expect(
    sessions.filter(
      (session) =>
        Date.parse(session.starts_at) <= now &&
        Date.parse(session.ends_at) > now,
    ),
  ).toHaveLength(1)
  for (const [index, session] of sessions.entries())
    for (const other of sessions.slice(index + 1))
      expect(overlaps(session, other)).toBe(false)
})
