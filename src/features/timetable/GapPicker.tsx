import { Dialog } from '../../app/Dialog'
import type { Board, Card } from '../../domain/kanban'
import { formatLength } from '../../domain/length'
import { Priority } from '../kanban/Priority'

/** Lists the tasks that fit a free gap, so one tap plans one of them. */
export function GapPicker({
  minutes,
  label,
  cards,
  boards,
  pending,
  error,
  onPick,
  onClose,
}: {
  minutes: number
  label: string
  cards: Card[]
  boards: Board[]
  pending: boolean
  error: Error | null
  onPick: (card: Card) => void
  onClose: () => void
}) {
  return (
    <Dialog
      title={`Fits in ${formatLength(minutes)}`}
      className="gap-dialog"
      busy={pending}
      onClose={onClose}
    >
      <p className="muted">{label}</p>
      {error && (
        <p role="alert" className="error">
          {error.message}
        </p>
      )}
      {cards.length ? (
        <ul className="gap-tasks">
          {cards.map((card) => (
            <li key={card.id}>
              <button disabled={pending} onClick={() => onPick(card)}>
                <span>
                  <strong>{card.title}</strong>
                  <span className="muted">
                    {boards.find((board) => board.id === card.board_id)?.title}
                  </span>
                </span>
                <Priority value={card.priority} />
                <span>{formatLength(card.duration_minutes)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>No unplanned task is short enough. Shorten one, or add a new one.</p>
      )}
    </Dialog>
  )
}
