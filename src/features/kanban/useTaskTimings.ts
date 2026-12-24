import { useQuery } from '@tanstack/react-query'
import { useNow } from '../../app/useNow'
import type { Card } from '../../domain/kanban'
import {
  defaultPreferences,
  localDateTime,
  taskTimings,
} from '../../domain/scheduling'
import { getSchedulingSnapshot } from '../scheduling/api'

export type CardTiming = { state: 'now' | 'planned'; label: string }

export const cardState = (card: Card, timing?: CardTiming) =>
  card.completed_at ? 'done' : timing?.state

// Shares the timetable's cache, so sessions changed there show on the board.
export function useTaskTimings(ownerId: string, enabled: boolean) {
  const now = useNow()
  const { data } = useQuery({
    queryKey: ['timetable', ownerId],
    queryFn: getSchedulingSnapshot,
    enabled,
  })
  const timings = taskTimings(data?.sessions ?? [], now)
  const { timezone } = data?.preferences ?? defaultPreferences
  return (card: Card): CardTiming | undefined => {
    const timing = timings.get(card.id)
    if (!timing || card.completed_at || card.archived_at) return undefined
    if (timing.state === 'now') return { state: 'now', label: 'Now' }
    const [date, time] = localDateTime(timing.starts_at, timezone).split('T')
    const today = localDateTime(new Date(now).toISOString(), timezone)
    if (today.startsWith(date!)) return { state: 'planned', label: time! }
    const day = new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00Z`))
    return { state: 'planned', label: `${day}, ${time}` }
  }
}
