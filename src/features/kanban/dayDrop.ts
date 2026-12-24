import type { DragMoveEvent } from '@dnd-kit/core'
import type { Card } from '../../domain/kanban'

export type DropPreview = {
  time: string
  title: string
  box: { top: number; left: number; width: number; height: number }
}

const rows = (panel: Element) =>
  [...panel.querySelectorAll('.calendar-time-lane')].map((lane) =>
    lane.getBoundingClientRect(),
  )

/** The time of day, in minutes, where the dragged card's top edge sits. */
export function droppedMinutes(event: DragMoveEvent) {
  const panel = document.querySelector('.today-drop')
  const top = event.active.rect.current.translated?.top
  const first = panel && rows(panel)[0]
  // The phone agenda has no hours to aim at; use the next free time.
  if (!first?.height || top === undefined) return undefined
  const minutes = Math.round(((top - first.top) / first.height) * 2) * 15
  return Math.min(24 * 60 - 15, Math.max(0, minutes))
}

/** Where a block starting at `time` appears in the panel. */
export function previewAt(time: string, card: Card): DropPreview | null {
  const panel = document.querySelector('.today-drop')
  const first = panel && rows(panel)[0]
  if (!first?.height) return null
  const [hours, minutes] = time.split(':').map(Number)
  const scale = first.height / 30
  return {
    time,
    title: card.title,
    box: {
      top: first.top + (hours! * 60 + minutes!) * scale,
      left: first.left,
      width: first.width - 8,
      height: card.duration_minutes * scale,
    },
  }
}
