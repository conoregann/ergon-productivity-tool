import { Fragment } from 'react'
import type { Board, Card } from '../../domain/kanban'
import type { ScheduledSession } from '../../domain/scheduling'
import { localDateTime, sessionsOnDate } from '../../domain/scheduling'
import { sessionTimeLabel } from '../../domain/calendarExperience'
import { formatLength } from '../../domain/length'
import type { Gap } from '../../domain/length'
import './calendarExperience.css'

export function CalendarAgenda({
  dates,
  timezone,
  cards,
  boards,
  sessions,
  conflicts,
  isNow,
  gaps = [],
  onGap,
  onSession,
  onTask,
}: {
  dates: string[]
  timezone: string
  cards: Card[]
  boards: Board[]
  sessions: ScheduledSession[]
  conflicts: Set<string>
  isNow: (session: ScheduledSession) => boolean
  gaps?: Gap[]
  onGap?: (gap: Gap) => void
  onSession: (session: ScheduledSession) => void
  onTask: (card: Card) => void
}) {
  const time = (instant: string, date: string) => {
    const local = localDateTime(instant, timezone)
    return local.slice(0, 10) === date
      ? local.slice(11)
      : local.replace('T', ' ')
  }
  return (
    <div className="calendar-agenda" aria-label="Calendar agenda">
      {dates.map((date) => {
        const daySessions = sessionsOnDate(sessions, date, timezone).sort(
          (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
        )
        const deadlines = cards
          .filter((card) => card.due_date === date)
          .sort(
            (a, b) =>
              (a.due_time ?? '').localeCompare(b.due_time ?? '') ||
              a.title.localeCompare(b.title),
          )
        if (!daySessions.length && !deadlines.length && !gaps.length)
          return null
        // Fill buttons sit between the sessions they separate.
        const before = (
          session?: ScheduledSession,
          previous?: ScheduledSession,
        ) =>
          gaps
            .filter(
              (gap) =>
                (!session || gap.start < Date.parse(session.starts_at)) &&
                (!previous || gap.start >= Date.parse(previous.starts_at)),
            )
            .map((gap) => (
              <button
                key={gap.start}
                type="button"
                className="agenda-gap"
                onClick={() => onGap?.(gap)}
              >
                Fill {formatLength((gap.end - gap.start) / 60_000)}
                <span className="sr-only">
                  {' '}
                  from {time(new Date(gap.start).toISOString(), date)}
                </span>
              </button>
            ))
        return (
          <section
            className="agenda-day"
            key={date}
            aria-labelledby={`agenda-${date}`}
          >
            <h2 id={`agenda-${date}`}>
              <time dateTime={date}>
                {new Intl.DateTimeFormat('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                  timeZone: 'UTC',
                }).format(new Date(`${date}T12:00:00Z`))}
              </time>
            </h2>
            {deadlines.map((card) => (
              <button
                key={card.id}
                type="button"
                className="agenda-entry deadline-entry"
                aria-label={`Deadline ${card.title}${card.due_time ? ` at ${card.due_time}` : ''}${card.completed_at ? ' Completed' : ''}`}
                onClick={() => onTask(card)}
              >
                <span className="agenda-time">
                  Deadline{card.due_time ? ` · ${card.due_time}` : ''}
                </span>
                <strong>{card.title}</strong>
                {card.completed_at && (
                  <span className="calendar-completed">Completed</span>
                )}
              </button>
            ))}
            {daySessions.map((session, index) => {
              const card = cards.find((card) => card.id === session.card_id)
              if (!card) return null
              const board = boards.find((board) => board.id === card.board_id)
              return (
                <Fragment key={session.id}>
                  {before(session, daySessions[index - 1])}
                  <button
                    type="button"
                    className={`agenda-entry session-entry ${card.completed_at ? 'session-completed' : isNow(session) ? 'session-now' : ''}`}
                    onClick={() => onSession(session)}
                    aria-label={`Edit session ${card.title}, ${sessionTimeLabel(session.starts_at, timezone)} to ${sessionTimeLabel(session.ends_at, timezone)}${card.completed_at ? ', completed' : ''}${conflicts.has(session.id) ? ', overlap' : ''}`}
                  >
                    <span className="agenda-time">
                      {time(session.starts_at, date)} –{' '}
                      {time(session.ends_at, date)}
                    </span>
                    <strong>{card.title}</strong>
                    <span className="muted">{board?.title}</span>
                    {card.completed_at && (
                      <span className="calendar-completed">Completed</span>
                    )}
                    {!card.completed_at && isNow(session) && <span>Now</span>}
                    {(card.archived_at || board?.archived_at) && (
                      <span className="muted">Archived task or board</span>
                    )}
                    {conflicts.has(session.id) && (
                      <span className="calendar-overlap">
                        Overlaps another session
                      </span>
                    )}
                  </button>
                </Fragment>
              )
            })}
            {before(undefined, daySessions.at(-1))}
          </section>
        )
      })}
      {!dates.some(
        (date) =>
          cards.some((card) => card.due_date === date) ||
          sessionsOnDate(sessions, date, timezone).length,
      ) &&
        !gaps.length && <p className="muted">No tasks for these dates.</p>}
    </div>
  )
}
