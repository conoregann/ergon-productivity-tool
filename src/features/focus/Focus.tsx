import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNow } from '../../app/useNow'
import type { Shell } from '../../app/shell'
import type { Card } from '../../domain/kanban'
import { formatLength } from '../../domain/length'
import {
  defaultPreferences,
  localDateTime,
  overlaps,
} from '../../domain/scheduling'
import type { ScheduledSession } from '../../domain/scheduling'
import { getSchedulingSnapshot } from '../scheduling/api'
import { changeSession } from '../timetable/api'
import { useBoard } from '../kanban/useBoard'

function Running({
  ownerId,
  card,
  session,
  clash,
  now,
  shell,
  onPlan,
  onFinished,
}: {
  ownerId: string
  card: Card
  session: ScheduledSession
  clash: string | undefined
  now: number
  shell: Shell
  onPlan: () => void
  onFinished: () => void
}) {
  const cache = useQueryClient()
  const { query, mutation: board } = useBoard(ownerId, card.board_id)
  const extending = useMutation({
    mutationFn: () =>
      changeSession({
        kind: 'save',
        id: session.id,
        cardId: card.id,
        start: session.starts_at,
        end: new Date(Date.parse(session.ends_at) + 15 * 60_000).toISOString(),
        session,
      }),
    onSettled: () =>
      cache.invalidateQueries({ queryKey: ['timetable', ownerId] }),
  })
  const start = Date.parse(session.starts_at)
  const end = Date.parse(session.ends_at)
  const left = Math.max(0, Math.ceil((end - now) / 60_000))
  const used = Math.min(1, Math.max(0, (now - start) / (end - start)))
  const current = query.data?.cards.find((item) => item.id === card.id)
  const busy = board.isPending || extending.isPending
  const error = board.error ?? extending.error
  function finish() {
    if (!query.data || !current) return
    // This view may be gone before the save settles, so wait on the promise.
    void board
      .mutateAsync({
        command: {
          kind: 'saveCard',
          id: card.id,
          fields: { ...current, completed_at: new Date().toISOString() },
        },
        version: query.data.board.version,
      })
      .then(onFinished, () => {})
  }
  return (
    <section
      className="focus"
      aria-labelledby="focus-task"
      style={{ '--used': `${used * 100}%` } as CSSProperties}
    >
      <header className="workspace-header">
        {shell.home}
        <span className="header-space" />
        <button className="focus-back" onClick={onPlan}>
          Back to plan
        </button>
      </header>
      <div className="focus-body">
        <h1 id="focus-task">{card.title}</h1>
        <p className="focus-time" role="timer">
          {left ? formatLength(left) : 'Time’s up'}
          {left > 0 && <span className="sr-only"> left</span>}
        </p>
        {clash && <p>Runs into {clash}</p>}
        {(error || query.isError) && (
          <p role="alert">{error?.message ?? 'Unable to load this task.'}</p>
        )}
        <div className="focus-actions">
          <button
            className="focus-finish"
            disabled={busy || !current}
            onClick={finish}
          >
            {board.isPending ? 'Finishing…' : 'Finish'}
          </button>
          <button disabled={busy} onClick={() => extending.mutate()}>
            Add 15m
          </button>
        </div>
      </div>
    </section>
  )
}

/** Fills the screen with the task planned for now. */
export function Focus({
  ownerId,
  shell,
  onPlan,
}: {
  ownerId: string
  shell: Shell
  onPlan: () => void
}) {
  const now = useNow()
  const [held, setHeld] = useState<string | null>(null)
  const [finished, setFinished] = useState('')
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['timetable', ownerId],
    queryFn: getSchedulingSnapshot,
    refetchOnMount: 'always',
  })
  const { timezone } = data?.preferences ?? defaultPreferences
  const cardFor = (session: ScheduledSession) =>
    data?.cards.find(
      (card) =>
        card.id === session.card_id && !card.completed_at && !card.archived_at,
    )
  const open = (data?.sessions ?? [])
    .filter(cardFor)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
  const active = open.filter(
    (session) =>
      Date.parse(session.starts_at) <= now && now < Date.parse(session.ends_at),
  )
  // Stay on the same task when its time runs out, so it can still be finished
  // or extended.
  const session =
    active.find((session) => session.id === held) ??
    active[0] ??
    open.find((session) => session.id === held)
  if (session && session.id !== held) setHeld(session.id)
  const card = session && cardFor(session)
  if (session && card) {
    const clash = open.find(
      (other) => other.id !== session.id && overlaps(session, other),
    )
    return (
      <Running
        key={session.id}
        ownerId={ownerId}
        card={card}
        session={session}
        clash={clash && cardFor(clash)?.title}
        now={now}
        shell={shell}
        onPlan={onPlan}
        onFinished={() => setFinished(card.title)}
      />
    )
  }
  const today = localDateTime(new Date(now).toISOString(), timezone).slice(
    0,
    10,
  )
  const next = open.find(
    (session) =>
      Date.parse(session.starts_at) > now &&
      localDateTime(session.starts_at, timezone).startsWith(today),
  )
  return (
    <>
      <header className="workspace-header">
        {shell.home}
        {shell.nav}
        <span className="header-space" />
        {shell.account}
      </header>
      <div className="focus-empty">
        {isPending ? (
          <p role="status">Loading today…</p>
        ) : isError ? (
          <p role="alert">
            Unable to load today.{' '}
            <button onClick={() => void refetch()}>Try again</button>
          </p>
        ) : (
          <>
            {finished && <p role="status">Finished {finished}.</p>}
            <h1>Nothing planned right now</h1>
            <p className="muted">
              {next
                ? `Next, ${localDateTime(next.starts_at, timezone).slice(11)} ${cardFor(next)!.title}`
                : 'Nothing else is planned today.'}
            </p>
            <button onClick={onPlan}>Back to plan</button>
          </>
        )}
      </div>
    </>
  )
}
