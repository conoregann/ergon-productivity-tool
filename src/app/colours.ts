// Each name matches a --colour-* token in styles.css.
export const colours = ['blue', 'green', 'plum', 'rust', 'slate'] as const
export type Colour = (typeof colours)[number]
export type ColourChoice = { primary: Colour; secondary: Colour | 'none' }

const isColour = (value: string | null): value is Colour =>
  colours.includes(value as Colour)

export function loadColours(): ColourChoice {
  const primary = localStorage.getItem('ergon-primary')
  const secondary = localStorage.getItem('ergon-secondary')
  const choice = isColour(primary) ? primary : 'blue'
  return {
    primary: choice,
    secondary: isColour(secondary) && secondary !== choice ? secondary : 'none',
  }
}

export function applyColours({ primary, secondary }: ColourChoice) {
  document.documentElement.dataset.primary = primary
  document.documentElement.dataset.secondary = secondary
}

export function saveColours(choice: ColourChoice) {
  localStorage.setItem('ergon-primary', choice.primary)
  localStorage.setItem('ergon-secondary', choice.secondary)
  applyColours(choice)
}
