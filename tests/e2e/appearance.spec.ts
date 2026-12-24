import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { installBackend } from './backend.js'
import { choose } from './menus.js'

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
  await expect(page.locator('.today-panel .session-now')).toBeVisible()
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
  await choose(page, 'Account', 'Use dark mode')
  await page.screenshot({ path: testInfo.outputPath('board-dark.png') })
  await page.getByRole('button', { name: 'Week', exact: true }).click()
  await expect(page.locator('.session-now')).toContainText('Client onboarding')
  await page.screenshot({ path: testInfo.outputPath('week-dark.png') })
  await choose(page, 'Account', 'Use light mode')
  await page.mouse.move(600, 5)
  await page.screenshot({ path: testInfo.outputPath('week.png') })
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
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  const panel = page.getByRole('group', { name: 'Account' })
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

test('plans the day beside the board and adds tasks from one field', async ({
  page,
}, testInfo) => {
  const control = await setup(page)
  await openBoard(page)
  const today = page.getByRole('region', { name: 'Today' })
  await expect(today).toContainText('Wed 14 Oct')
  await expect(today).toContainText('Portfolio copy')
  await expect(today).not.toContainText('Prepare proposal')
  const field = page.getByRole('textbox', { name: 'New task' })
  await field.fill('Call the printer')
  control.failNext = true
  await field.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Simulated write failure')
  await expect(field).toHaveValue('Call the printer')
  await field.press('Enter')
  await expect(
    page.getByRole('region', { name: 'To do', exact: true }),
  ).toContainText('Call the printer')
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await today.getByRole('button', { name: 'Schedule task' }).click()
  await page
    .getByRole('combobox', { name: 'Task', exact: true })
    .selectOption({ label: 'Call the printer' })
  await page.getByLabel('Start time', { exact: true }).fill('2026-10-14T16:00')
  await page.getByLabel('End time', { exact: true }).fill('2026-10-14T16:30')
  await page.getByRole('button', { name: 'Save session', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(today).toContainText('Call the printer')
  await expect(task(page, 'Call the printer')).toContainText('Planned 16:00')
  await page.screenshot({ path: testInfo.outputPath('plan.png') })
  await today.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('today.png') })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})
