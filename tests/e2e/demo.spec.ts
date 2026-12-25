import { expect, test } from '@playwright/test'

test('the demo opens a working sample board without an account or a server', async ({
  page,
}) => {
  test.slow()
  const task = (title: string) =>
    page.getByRole('button', { name: `Open task ${title}` })
  const outside: string[] = []
  const problems: string[] = []
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url())
    if (protocol.startsWith('http') && host !== '127.0.0.1:4173')
      outside.push(request.url())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  // A real session saved in this browser must be neither used nor changed.
  await page.addInitScript(() =>
    localStorage.setItem('sb-ergon-auth-token', 'saved-session'),
  )
  await page.route('https://ergon.test/**', (route) => route.abort())
  await page.goto('/?demo')
  await expect(page.getByText('Changes stay in this tab')).toBeVisible({
    timeout: 45_000,
  })
  await expect(task('Reply to beta feedback')).toBeVisible()
  expect(
    await page.evaluate(() => localStorage.getItem('sb-ergon-auth-token')),
  ).toBe('saved-session')

  const add = page.getByRole('textbox', { name: 'New task and length' })
  await add.fill('Try Ergon 30m')
  await add.press('Enter')
  await expect(task('Try Ergon')).toBeVisible()

  await page.getByRole('button', { name: 'Week', exact: true }).click()
  await expect(page.getByText('Record the product tour').first()).toBeVisible()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Write the launch post' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Back to plan' }).click()
  await expect(task('Try Ergon')).toBeVisible()

  await page.getByRole('button', { name: 'Board options' }).click()
  await expect(
    page.getByRole('button', { name: 'Board settings' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share board' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.reload()
  await expect(task('Reply to beta feedback')).toBeVisible({
    timeout: 45_000,
  })
  await expect(task('Try Ergon')).toHaveCount(0)
  expect(outside).toEqual([])
  expect(problems).toEqual([])
})

test('visitors can enter and leave the demo from the sign-in page', async ({
  page,
}) => {
  test.slow()
  await page.goto('/')
  await page.getByRole('link', { name: 'Try the demo' }).click()
  await expect(page.getByText('Changes stay in this tab')).toBeVisible({
    timeout: 45_000,
  })
  await page.getByRole('button', { name: 'Account' }).click()
  await page.getByRole('button', { name: 'Leave demo' }).click()
  await expect(
    page.getByRole('heading', { name: 'Welcome to Ergon' }),
  ).toBeVisible()
})

test('demo tasks name their labels and keep short titles readable', async ({
  page,
}) => {
  test.slow()
  await page.goto('/?demo')
  const short = page.getByRole('button', {
    name: 'Open task Reply to beta feedback',
  })
  await expect(short).toBeVisible({ timeout: 45_000 })
  const title = await short.getByRole('heading').boundingBox()
  expect(title!.height).toBeLessThan(50)
  const label = page.getByRole('img', { name: 'Label: Design' }).first()
  expect(
    await label.evaluate((node) => getComputedStyle(node, '::after').content),
  ).toBe('"Design"')
})
