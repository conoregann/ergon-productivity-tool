import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Column, Command } from '../../domain/kanban'

/** Adds a task by title to the first column. Details can be filled in later. */
export function AddTask({
  column,
  disabled,
  busy,
  onAdd,
}: {
  column: Column | undefined
  disabled: boolean
  busy: boolean
  onAdd: (command: Command) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  async function add() {
    const text = title.trim()
    if (!text || !column || busy) return
    try {
      await onAdd({
        kind: 'createCard',
        id: crypto.randomUUID(),
        columnId: column.id,
        fields: {
          title: text,
          description: '',
          priority: 'none',
          due_date: null,
          due_time: null,
          completed_at: null,
          archived_at: null,
        },
      })
      setTitle((current) => (current.trim() === text ? '' : current))
    } catch {
      /* The board shows the error; keep the title so it can be retried. */
    }
  }
  return (
    <form
      className="add-field"
      onSubmit={(event) => {
        event.preventDefault()
        void add()
      }}
    >
      <Plus aria-hidden="true" />
      <input
        aria-label="New task"
        placeholder={column ? 'Add a task' : 'Add a column first'}
        value={title}
        maxLength={500}
        disabled={disabled || !column}
        onChange={(event) => setTitle(event.target.value)}
      />
    </form>
  )
}
