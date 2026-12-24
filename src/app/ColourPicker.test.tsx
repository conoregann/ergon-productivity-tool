import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { ColourPicker } from './ColourPicker'
import { loadColours } from './colours'

beforeEach(() => localStorage.clear())

const group = (name: string) =>
  within(screen.getByRole('group', { name, hidden: true }))
const swatch = (legend: string, name: string) =>
  group(legend).getByRole('radio', { name, hidden: true })

it('defaults to a primary colour only and remembers a choice', async () => {
  render(<ColourPicker />)
  expect(swatch('Primary', 'Blue')).toBeChecked()
  expect(swatch('Secondary', 'None')).toBeChecked()
  await userEvent.click(swatch('Primary', 'Green'))
  await userEvent.click(swatch('Secondary', 'Slate'))
  expect(document.documentElement.dataset).toMatchObject({
    primary: 'green',
    secondary: 'slate',
  })
  expect(loadColours()).toEqual({ primary: 'green', secondary: 'slate' })
})

it('never uses one colour for both roles', async () => {
  render(<ColourPicker />)
  await userEvent.click(swatch('Secondary', 'Plum'))
  await userEvent.click(swatch('Primary', 'Plum'))
  expect(swatch('Secondary', 'None')).toBeChecked()
  expect(loadColours()).toEqual({ primary: 'plum', secondary: 'none' })
})

it('ignores unknown stored colours', () => {
  localStorage.setItem('ergon-primary', 'neon')
  localStorage.setItem('ergon-secondary', 'blue')
  expect(loadColours()).toEqual({ primary: 'blue', secondary: 'none' })
})
