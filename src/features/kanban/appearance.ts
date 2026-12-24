import type { CSSProperties } from 'react'
import type { Card } from '../../domain/kanban'

/** A card is as tall as its length, at the same scale as today's hours. */
export const cardSize = (card: Card) =>
  ({ '--minutes': card.duration_minutes }) as CSSProperties

export const cardClass = (card: Card) =>
  card.duration_minutes < 60 ? 'task-card is-short' : 'task-card'

export const boardBackgrounds = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'sand', label: 'Sand' },
  { value: 'rose', label: 'Rose' },
  { value: 'lavender', label: 'Lavender' },
  { value: 'blue', label: 'Blue' },
  { value: 'sage', label: 'Sage' },
  { value: 'forest', label: 'Forest' },
  { value: 'orange', label: 'Orange' },
  { value: 'gold', label: 'Gold' },
  { value: 'teal', label: 'Teal' },
  { value: 'grey', label: 'Grey' },
]
