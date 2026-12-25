import type { WorkspaceExport } from './portability.js'
import { addDays, localDateTime, toInstant } from './scheduling.js'

const minute = 60_000

export const demoBoardTitle = 'Product launch'

/** A sample workspace planned around `now`, so there is always a task to focus on. */
export function demoWorkspace(now: number, timezone: string): WorkspaceExport {
  let lastId = 0
  const newId = () =>
    `00000000-0000-4000-8000-${String(++lastId).padStart(12, '0')}`
  const data: WorkspaceExport = {
    format: 'ergon',
    version: 1,
    boards: [],
    columns: [],
    cards: [],
    labels: [],
    card_labels: [],
    scheduled_sessions: [],
  }
  const today = localDateTime(new Date(now).toISOString(), timezone).slice(
    0,
    10,
  )
  const quarter = Math.floor(now / (15 * minute)) * 15 * minute
  const at = (days: number, time: string) =>
    Date.parse(toInstant(`${addDays(today, days)}T${time}`, timezone))

  function board(title: string, background: string) {
    const board_id = newId()
    data.boards.push({ id: board_id, title, background, archived_at: null })
    const [todo, doing, done] = ['To do', 'In progress', 'Done'].map(
      (title, position) => {
        const id = newId()
        data.columns.push({ id, board_id, title, position })
        return id
      },
    ) as [string, string, string]
    return { board_id, todo, doing, done }
  }
  function label(board_id: string, name: string, color: string) {
    const id = newId()
    data.labels.push({ id, board_id, name, color })
    return id
  }
  function card(
    board_id: string,
    column_id: string,
    title: string,
    duration_minutes: number,
    options: {
      description?: string
      priority?: string
      due?: number
      label?: string
      start?: number
      completed?: boolean
    } = {},
  ) {
    const id = newId()
    data.cards.push({
      id,
      board_id,
      column_id,
      title,
      duration_minutes,
      description: options.description ?? '',
      priority: options.priority ?? 'none',
      position: data.cards.filter((item) => item.column_id === column_id)
        .length,
      due_date: options.due === undefined ? null : addDays(today, options.due),
      due_time: null,
      completed_at: options.completed ? new Date(now).toISOString() : null,
      archived_at: null,
    })
    if (options.label)
      data.card_labels.push({ board_id, card_id: id, label_id: options.label })
    if (options.start !== undefined)
      data.scheduled_sessions.push({
        id: newId(),
        card_id: id,
        starts_at: new Date(options.start).toISOString(),
        ends_at: new Date(
          options.start + duration_minutes * minute,
        ).toISOString(),
      })
  }

  const launch = board(demoBoardTitle, 'neutral')
  const design = label(launch.board_id, 'Design', '#7a2e8e')
  const writing = label(launch.board_id, 'Writing', '#0b6b4f')
  card(launch.board_id, launch.todo, 'Record the product tour', 120, {
    description: 'Two minutes at most. Show planning a day from the board.',
    priority: 'high',
    due: 2,
    start: at(1, '09:00'),
  })
  card(launch.board_id, launch.todo, 'Reply to beta feedback', 30, {
    priority: 'urgent',
    due: 0,
  })
  card(launch.board_id, launch.todo, 'Check the pricing page', 60, {
    due: 3,
    label: design,
  })
  card(launch.board_id, launch.todo, 'Draft the press email', 90, {
    label: writing,
  })
  card(launch.board_id, launch.doing, 'Write the launch post', 90, {
    description: 'Lead with the problem, then the idea that work has size.',
    priority: 'medium',
    due: 1,
    label: writing,
    start: quarter - 30 * minute,
  })
  card(launch.board_id, launch.doing, 'Prepare the screenshots', 45, {
    label: design,
    start: quarter + 120 * minute,
  })
  card(launch.board_id, launch.done, 'Agree the launch date', 30, {
    completed: true,
    start: quarter - 75 * minute,
  })
  card(launch.board_id, launch.done, 'Set up the waiting list', 60, {
    completed: true,
  })

  const home = board('Home', 'sage')
  card(home.board_id, home.todo, 'Book the dentist', 15, { due: 4 })
  card(home.board_id, home.todo, 'Plan the weekend trip', 60, {
    start: at(2, '18:00'),
  })
  card(home.board_id, home.doing, 'Fix the bike', 90)
  return data
}
