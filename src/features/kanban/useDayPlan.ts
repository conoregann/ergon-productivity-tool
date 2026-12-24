import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNow } from '../../app/useNow'
import type { Card } from '../../domain/kanban'
import {
  defaultPreferences,
  localDateTime,
  taskTimings,
} from '../../domain/scheduling'
import type { SchedulingSnapshot } from '../../domain/scheduling'
import { formatLength, freeStart } from '../../domain/length'
import {
  executeSchedulingCommand,
  getSchedulingSnapshot,
} from '../scheduling/api'

export type CardTiming = { state: 'now' | 'planned'; label: string }

export const cardState = (card: Card, timing?: CardTiming) =>
  card.completed_at ? 'done' : timing?.state

// Shares the timetable's cache, so sessions changed there show on the board.
export function useDayPlan(ownerId: string, enabled: boolean) {
  const cache = useQueryClient()
  const queryKey = ['timetable', ownerId]
  const now = useNow()
  const [message, setMessage] = useState('')
  const { data } = useQuery({
    queryKey,
    queryFn: getSchedulingSnapshot,
    enabled,
  })
  const sessions = data?.sessions ?? []
  const timings = taskTimings(sessions, now)
  const { timezone } = data?.preferences ?? defaultPreferences
  const today = localDateTime(new Date(now).toISOString(), timezone).slice(
    0,
    10,
  )
  const planning = useMutation({
    mutationKey: ['plan', ownerId],
    mutationFn: ({ card, start }: { card: Card; start: number }) =>
      executeSchedulingCommand({
        kind: 'create',
        id: crypto.randomUUID(),
        cardId: card.id,
        starts_at: new Date(start).toISOString(),
        ends_at: new Date(start + card.duration_minutes * 60_000).toISOString(),
      }),
    // Show the block in place at once; the refetch confirms or removes it.
    onMutate: ({ card, start }) => {
      void cache.cancelQueries({ queryKey })
      cache.setQueryData<SchedulingSnapshot>(
        queryKey,
        (current) =>
          current && {
            ...current,
            sessions: [
              ...current.sessions,
              {
                id: `pending-${card.id}`,
                owner_id: ownerId,
                card_id: card.id,
                starts_at: new Date(start).toISOString(),
                ends_at: new Date(
                  start + card.duration_minutes * 60_000,
                ).toISOString(),
                version: 1,
                created_at: '',
                updated_at: '',
              },
            ],
          },
      )
    },
    onError: (error) => setMessage(error.message),
    // Tasks planned in quick succession refetch once, after the last save.
    onSettled: () => {
      if (cache.isMutating({ mutationKey: ['plan', ownerId] }) === 1)
        return cache.invalidateQueries({ queryKey })
    },
  })

  function timeLabel(instant: string) {
    const [date, time] = localDateTime(instant, timezone).split('T')
    if (date === today) return time!
    const day = new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00Z`))
    return `${day}, ${time}`
  }
  function timingForCard(card: Card): CardTiming | undefined {
    const timing = timings.get(card.id)
    if (!timing || card.completed_at || card.archived_at) return undefined
    return timing.state === 'now'
      ? { state: 'now', label: 'Now' }
      : { state: 'planned', label: timeLabel(timing.starts_at) }
  }
  /** `minutes` is the time of day dropped on; without it, the next free time. */
  function slotFor(card: Card, minutes?: number) {
    if (!data) return null
    // A finished task no longer holds its time.
    const busy = sessions.filter(
      (session) =>
        !data.cards.find((item) => item.id === session.card_id)?.completed_at,
    )
    try {
      const start = freeStart(
        busy,
        card.duration_minutes,
        timezone,
        Date.now(),
        minutes,
      )
      return start === null
        ? null
        : {
            start,
            time: localDateTime(new Date(start).toISOString(), timezone).slice(
              11,
            ),
          }
    } catch {
      return null // The dropped time does not exist when clocks change.
    }
  }
  function plan(card: Card, minutes?: number) {
    const slot = slotFor(card, minutes)
    if (!slot) {
      setMessage(
        `No free ${formatLength(card.duration_minutes)} left today for ${card.title}.`,
      )
      return
    }
    setMessage('')
    planning.mutate({ card, start: slot.start })
  }
  return { timingForCard, slotFor, plan, message }
}
