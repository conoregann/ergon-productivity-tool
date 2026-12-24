import type { ReactNode } from 'react'
import { useDroppable } from '@dnd-kit/core'
import type { DropPreview } from './dayDrop'

export function TodayDrop({
  disabled,
  preview,
  children,
}: {
  disabled: boolean
  preview: DropPreview | null
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'today',
    disabled,
    data: { kind: 'today', label: 'Today' },
  })
  return (
    <div
      ref={setNodeRef}
      className={`today-drop ${isOver && !preview ? 'drop-target' : ''}`}
    >
      {children}
      {preview && (
        <div className="drop-preview" style={preview.box} aria-hidden="true">
          <strong>{preview.title}</strong>
          <span>{preview.time}</span>
        </div>
      )}
    </div>
  )
}
