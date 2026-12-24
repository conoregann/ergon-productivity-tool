import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import type { SchedulingSnapshot } from '../../domain/scheduling'
import { Focus } from './Focus'

vi.mock('../scheduling/api', () => ({
  getSchedulingSnapshot: () => new Promise(() => {}),
}))
vi.mock('../kanban/api', () => ({
  getBoardSnapshot: () => new Promise(() => {}),
}))
afterEach(() => vi.useRealTimers())

it('stays on a task when its time runs out so it can be finished or extended', () => {
  vi.useFakeTimers({ now: Date.parse('2026-10-14T10:29:30Z') })
  const cache = new QueryClient()
  cache.setQueryData(['timetable', 'alice'], {
    boards: [],
    labels: [],
    card_labels: [],
    preferences: null,
    cards: [{ id: 'a', board_id: 'work', title: 'Client onboarding' }],
    sessions: [
      {
        id: 's',
        card_id: 'a',
        starts_at: '2026-10-14T10:00:00Z',
        ends_at: '2026-10-14T10:30:00Z',
      },
    ],
  } as unknown as SchedulingSnapshot)
  render(
    <QueryClientProvider client={cache}>
      <Focus ownerId="alice" shell={{ home: null }} onPlan={() => {}} />
    </QueryClientProvider>,
  )
  expect(screen.getByRole('timer')).toHaveTextContent('1m left')
  act(() => vi.advanceTimersByTime(60_000))
  expect(screen.getByRole('timer')).toHaveTextContent('Time’s up')
  expect(screen.getByRole('button', { name: 'Add 15m' })).toBeEnabled()
})
