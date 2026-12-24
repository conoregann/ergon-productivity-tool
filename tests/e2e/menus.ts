import type { Page } from '@playwright/test'

/** Opens a top bar menu and chooses an item from it. */
export async function choose(page: Page, menu: string, item: string | RegExp) {
  await page.getByRole('button', { name: menu, exact: true }).click()
  await page
    .getByRole('group', { name: menu, exact: true })
    .getByRole('button', { name: item, exact: typeof item === 'string' })
    .click()
}
