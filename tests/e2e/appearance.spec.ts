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
    extra: {
      priority?: string
      due_date?: string
      completed_at?: string
      duration_minutes?: number
    } = {},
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
    duration_minutes: 60,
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
        duration_minutes: 120,
      }),
      card('flights', 'To do', 'Book flights', { duration_minutes: 30 }),
      card('figures', 'To do', 'Quarterly figures', { duration_minutes: 90 }),
      card('onboarding', 'In progress', 'Client onboarding', {
        duration_minutes: 90,
      }),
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
  const field = page.getByRole('textbox', { name: 'New task and length' })
  await field.fill('Call the printer 45m')
  control.failNext = true
  await field.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Simulated write failure')
  await expect(field).toHaveValue('Call the printer 45m')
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

test('sizes tasks by length and plans them into free time', async ({
  page,
}, testInfo) => {
  const control = await setup(page)
  await openBoard(page)
  const today = page.getByRole('region', { name: 'Today' })
  // Now is 10:20: 7h 40m remain, less 1h 10m and 1h already planned.
  await expect(today).toContainText('5h 30m free')
  const height = async (title: string) =>
    (await task(page, title).boundingBox())!.height
  const hour = 64
  expect(await height('Quarterly figures')).toBe(hour * 1.5)
  expect(await height('Prepare proposal')).toBe(hour * 2)
  expect(await height('Book flights')).toBeLessThan(hour * 0.75)
  if (testInfo.project.name === 'chromium') {
    const source = (await task(page, 'Quarterly figures').boundingBox())!
    const block = (await today
      .locator('[data-session-id=copy-session]')
      .boundingBox())!
    // Drop level with 13:30, which would run into the 14:00 session.
    const top = block.y - hour / 2
    await page.mouse.move(source.x + 20, source.y + 10)
    await page.mouse.down()
    await page.mouse.move(source.x + 60, source.y + 20, { steps: 3 })
    await page.mouse.move(block.x + 60, top + 10, { steps: 12 })
    await expect(page.locator('.drop-preview')).toContainText('12:30')
    await page.screenshot({ path: testInfo.outputPath('drag-to-day.png') })
    await page.mouse.up()
  } else {
    await page
      .getByRole('button', {
        name: 'Plan Quarterly figures in the next free time',
      })
      .click()
  }
  const time = testInfo.project.name === 'chromium' ? '12:30' : '11:30'
  await expect(task(page, 'Quarterly figures')).toContainText(`Planned ${time}`)
  await expect(today).toContainText('4h free')
  await expect
    .poll(() =>
      [...control.seed.sessions.values()].find(
        (session) => session.card_id === 'figures',
      ),
    )
    .toMatchObject({ starts_at: `2026-10-14T${time}:00.000Z` })
  expect(control.seed.boards.get('work')!.cards[2]!.column_id).toBe('To do')
  const flights = page.getByRole('button', {
    name: 'Plan Book flights in the next free time',
  })
  await flights.press('Enter')
  await expect(flights).toHaveCount(0)
  await expect(today).toContainText('3h 30m free')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('planned.png') })
})

test('explains when a task no longer fits, and undoes a failed plan', async ({
  page,
}, testInfo) => {
  const control = await setup(page)
  await openBoard(page)
  await task(page, 'Quarterly figures').click()
  await page.getByLabel('Length', { exact: true }).selectOption('4h')
  await page.screenshot({ path: testInfo.outputPath('editor.png') })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page
    .getByRole('button', {
      name: 'Plan Quarterly figures in the next free time',
    })
    .click()
  await expect(page.locator('.plan-message')).toContainText(
    'No free 4h left today',
  )
  control.failNext = true
  await page
    .getByRole('button', { name: 'Plan Book flights in the next free time' })
    .click()
  await expect(page.locator('.plan-message')).toContainText(
    'Simulated write failure',
  )
  await expect(task(page, 'Book flights')).not.toContainText('Planned')
  expect(control.seed.sessions.size).toBe(4)
})

test('focuses on the current task, extends it, and finishes it', async ({
  page,
}, testInfo) => {
  const control = await setup(page)
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  const timer = page.getByRole('timer')
  await expect(
    page.getByRole('heading', { name: 'Client onboarding' }),
  ).toBeVisible()
  await expect(timer).toHaveText('1h 10m left')
  await page.screenshot({ path: testInfo.outputPath('focus.png') })
  control.failNext = true
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Simulated write failure')
  await page.getByRole('button', { name: 'Add 15m', exact: true }).click()
  await expect(timer).toHaveText('1h 25m left')
  await page.getByRole('button', { name: 'Back to plan' }).click()
  await page.clock.setFixedTime(new Date('2026-10-14T11:00:00Z'))
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(timer).toHaveText('45m left')
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Nothing planned right now' }),
  ).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'Finished Client onboarding.',
  )
  await expect(page.getByText('Next, 14:00 Portfolio copy')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('focus-empty.png') })
  const cards = control.seed.boards.get('work')!.cards
  const done = cards.find((card) => card.id === 'onboarding')!
  expect(done.completed_at).not.toBeNull()
  expect(done.column_id).toBe('In progress')
})

test('fills a gap in the day from the phone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'The desktop drags instead')
  const control = await setup(page)
  await openBoard(page)
  const today = page.getByRole('region', { name: 'Today' })
  const fill = today.getByRole('button', { name: /^Fill 2h 30m from 11:30/ })
  await fill.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('gaps.png') })
  await fill.click()
  const dialog = page.getByRole('dialog', { name: 'Fits in 2h 30m' })
  await expect(dialog).toContainText('11:30 to 14:00')
  // Tasks that are already planned are left out.
  await expect(dialog.getByRole('listitem')).toHaveCount(2)
  await page.screenshot({ path: testInfo.outputPath('gap-picker.png') })
  await dialog.getByRole('button', { name: /Quarterly figures/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    today.getByRole('button', { name: /^Fill 1h from 13:00/ }),
  ).toBeVisible()
  expect(
    [...control.seed.sessions.values()].find(
      (session) => session.card_id === 'figures',
    ),
  ).toMatchObject({
    starts_at: '2026-10-14T11:30:00.000Z',
    ends_at: '2026-10-14T13:00:00.000Z',
  })
})

test('keeps the profile picture round and gives lists the menu style', async ({
  page,
}, testInfo) => {
  await setup(page)
  await page.addInitScript(() => {
    const key = 'sb-ergon-auth-token'
    const session = JSON.parse(localStorage.getItem(key)!)
    session.user.user_metadata = {
      user_name: 'Sam',
      avatar_url:
        'data:image/svg+xml,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#7a9"/><circle cx="150" cy="100" r="80" fill="#fff"/></svg>',
        ),
    }
    localStorage.setItem(key, JSON.stringify(session))
  })
  await page.reload()
  const picture = page
    .getByRole('button', { name: 'Account', exact: true })
    .getByRole('img', { name: 'GitHub profile' })
  const { width, height } = (await picture.boundingBox())!
  expect(width).toBe(32)
  expect(height).toBe(32)
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.screenshot({ path: testInfo.outputPath('account.png') })
  await page.keyboard.press('Escape')
  await openBoard(page)
  await task(page, 'Prepare proposal').click()
  const priority = page.getByLabel('Priority', { exact: true })
  await priority.click()
  await page.screenshot({ path: testInfo.outputPath('priority-list.png') })
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(priority).toHaveValue('urgent')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(task(page, 'Prepare proposal')).toContainText('Urgent')
  await expect(page.locator('.priority-urgent')).toHaveCSS(
    'background-color',
    'rgb(209, 37, 27)',
  )
})

test('plans several tasks in a row without waiting for each save', async ({
  page,
}) => {
  const control = await setup(page)
  await openBoard(page)
  await page.route('**/rpc/create_session', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.fallback()
  })
  await page
    .getByRole('button', {
      name: 'Plan Quarterly figures in the next free time',
    })
    .click()
  await page
    .getByRole('button', { name: 'Plan Book flights in the next free time' })
    .click()
  await expect(task(page, 'Quarterly figures')).toContainText('Planned 11:30')
  await expect(task(page, 'Book flights')).toContainText('Planned 13:00')
  await expect.poll(() => control.seed.sessions.size).toBe(6)
  await expect(page.getByRole('region', { name: 'Today' })).toContainText(
    '3h 30m free',
  )
})
