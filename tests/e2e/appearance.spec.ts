import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { installBackend } from './backend.js'

const owner_id = '00000000-0000-0000-0000-000000000001'
const base = {
  owner_id,
  version: 1,
  created_at: '2026-10-08T09:00:00Z',
  updated_at: '2026-10-08T09:00:00Z',
}

async function setup(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2026-10-14T10:20:00Z'))
  const control = await installBackend(page)
  const card = (
    id: string,
    column: string,
    title: string,
    extra: { priority?: string; due_date?: string; completed_at?: string } = {},
  ) => ({
    ...base,
    id,
    board_id: 'work',
    column_id: column,
    title,
    description: '',
    priority: 'none',
    position: 0,
    due_date: null,
    due_time: null,
    completed_at: null,
    archived_at: null,
    ...extra,
  })
  control.seed.boards.set('work', {
    board: {
      ...base,
      id: 'work',
      title: 'Personal projects',
      background: 'neutral',
      archived_at: null,
    },
    columns: ['To do', 'In progress', 'Done'].map((title, position) => ({
      ...base,
      id: title,
      board_id: 'work',
      title,
      position,
    })),
    cards: [
      card('proposal', 'To do', 'Prepare proposal', {
        priority: 'high',
        due_date: '2026-10-16',
      }),
      card('flights', 'To do', 'Book flights'),
      card('onboarding', 'In progress', 'Client onboarding'),
      card('copy', 'In progress', 'Portfolio copy', { priority: 'low' }),
      card('notes', 'Done', 'Research notes', {
        completed_at: '2026-10-14T10:00:00Z',
      }),
    ],
    labels: [],
    cardLabels: [],
  })
  for (const [card_id, day, start, end] of [
    ['notes', 14, '09:00', '10:00'],
    ['onboarding', 14, '10:00', '11:30'],
    ['copy', 14, '14:00', '15:00'],
    ['proposal', 15, '09:00', '11:00'],
  ])
    control.seed.sessions.set(`${card_id}-session`, {
      ...base,
      id: `${card_id}-session`,
      card_id: String(card_id),
      starts_at: `2026-10-${day}T${start}:00Z`,
      ends_at: `2026-10-${day}T${end}:00Z`,
    })
  await page.goto('/')
  return control
}
const openBoard = (page: Page) =>
  page.getByRole('button', { name: 'Open board Personal projects' }).click()
const task = (page: Page, title: string) =>
  page.locator('.task-card').filter({ hasText: title })

test('tasks show whether they are unplanned, planned, current, or done', async ({
  page,
}, testInfo) => {
  await setup(page)
  await openBoard(page)
  await expect(task(page, 'Client onboarding')).toContainText('Now')
  await expect(task(page, 'Client onboarding')).toHaveAttribute(
    'data-state',
    'now',
  )
  await expect(task(page, 'Portfolio copy')).toContainText('Planned 14:00')
  await expect(task(page, 'Prepare proposal')).toContainText(
    'Planned Thu 15 Oct, 09:00',
  )
  await expect(task(page, 'Research notes')).toHaveAttribute(
    'data-state',
    'done',
  )
  await expect(task(page, 'Book flights')).not.toHaveAttribute('data-state')
  await page.screenshot({ path: testInfo.outputPath('board.png') })
  await page.getByRole('button', { name: 'Use dark mode' }).click()
  await page.screenshot({ path: testInfo.outputPath('board-dark.png') })
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await expect(page.locator('.session-now')).toContainText('Client onboarding')
  await page.screenshot({ path: testInfo.outputPath('timetable-dark.png') })
  await page.getByRole('button', { name: 'Use light mode' }).click()
  await page.mouse.move(600, 5)
  await page.screenshot({ path: testInfo.outputPath('timetable.png') })
})

test('primary and secondary colours apply by keyboard and persist', async ({
  page,
}, testInfo) => {
  await setup(page)
  await openBoard(page)
  const current = task(page, 'Client onboarding')
  const planned = task(page, 'Portfolio copy')
  await expect(current).toHaveCSS('background-color', 'rgb(36, 56, 232)')
  await expect(planned).toHaveCSS('background-color', 'rgb(10, 10, 10)')
  await page.getByRole('button', { name: 'Colour', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Colour' })
  await panel
    .getByRole('group', { name: 'Primary' })
    .getByRole('radio', { name: 'Blue' })
    .press('ArrowRight')
  await panel
    .getByRole('group', { name: 'Secondary' })
    .getByRole('radio', { name: 'Slate' })
    .check()
  await expect(current).toHaveCSS('background-color', 'rgb(11, 107, 79)')
  await expect(planned).toHaveCSS('background-color', 'rgb(70, 86, 107)')
  await expect(panel).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('colour-picker.png') })
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await page.reload()
  await openBoard(page)
  await expect(current).toHaveCSS('background-color', 'rgb(11, 107, 79)')
})
