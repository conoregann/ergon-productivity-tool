import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { useDroppable } from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  AlignLeft,
  ArrowRight,
  Check,
  GripVertical,
  Plus,
  CalendarDays,
  Clock,
  MoreHorizontal,
} from 'lucide-react'
import { Rename } from '../../app/Rename'
import type { Card, Column, Label } from '../../domain/kanban'
import { formatLength } from '../../domain/length'
import { Priority } from './Priority'
import { cardClass, cardSize } from './appearance'
import { cardState } from './useDayPlan'
import type { CardTiming } from './useDayPlan'

type Props = {
  column: Column
  cards: Card[]
  labelsForCard: (card: Card) => Label[]
  timingForCard: (card: Card) => CardTiming | undefined
  onPlanCard?: ((card: Card) => void) | undefined
  disabled: boolean
  onEdit: () => void
  onAdd: () => void
  onEditCard: (card: Card) => void
  onRename: (title: string) => Promise<void>
  dropTarget: string | null
  dragging: boolean
}

export function CardContent({
  card,
  labels = [],
  timing,
}: {
  card: Card
  labels?: Label[]
  timing?: CardTiming | undefined
}) {
  return (
    <>
      <div className="task-heading">
        <h4>{card.title}</h4>
        {(card.priority !== 'none' || labels.length > 0) && (
          <div className="task-markers">
            <Priority value={card.priority} />
            {labels.map((label) => (
              <span
                className="card-label-tab"
                key={label.id}
                role="img"
                aria-label={`Label: ${label.name}`}
                title={label.name}
                style={
                  {
                    '--label': label.color,
                    backgroundColor: label.color,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}
      </div>
      <div className="task-meta">
        {card.completed_at && (
          <span className="quiet-badge completion-badge">
            <Check aria-hidden="true" />
            Completed
          </span>
        )}
        {timing && (
          <span className="task-timing">
            <Clock aria-hidden="true" />
            {timing.state === 'planned' && (
              <span className="sr-only">Planned </span>
            )}
            {timing.label}
          </span>
        )}
        {card.due_date && (
          <span className="deadline">
            <CalendarDays aria-hidden="true" />
            <time
              dateTime={
                card.due_time
                  ? `${card.due_date}T${card.due_time}`
                  : card.due_date
              }
            >
              Due {card.due_date}
              {card.due_time ? ` at ${card.due_time}` : ''}
            </time>
          </span>
        )}
        {card.description && (
          <AlignLeft role="img" aria-label="Has a description" />
        )}
        <span className="task-length">
          {formatLength(card.duration_minutes)}
        </span>
      </div>
    </>
  )
}

function TaskCard({
  card,
  labels,
  timing,
  disabled,
  onEdit,
  onPlan,
  dropTarget,
}: {
  dropTarget: boolean
  card: Card
  labels: Label[]
  timing: CardTiming | undefined
  disabled: boolean
  onEdit: () => void
  onPlan: (() => void) | undefined
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: 'card:' + card.id,
    disabled,
    transition: { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    data: {
      kind: 'card',
      cardId: card.id,
      columnId: card.column_id,
      label: card.title,
    },
  })
  const dragged = useRef(false)
  useEffect(() => {
    if (isDragging) dragged.current = true
  }, [isDragging])
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      onMouseDown={(event) => {
        dragged.current = false
        listeners?.onMouseDown?.(event)
      }}
      onTouchStart={(event) => {
        dragged.current = false
        listeners?.onTouchStart?.(event)
      }}
      onClick={() => {
        if (!disabled && !dragged.current) onEdit()
      }}
      style={{
        ...cardSize(card),
        transform: isDragging ? undefined : CSS.Transform.toString(transform),
        transition,
      }}
      data-state={cardState(card, timing)}
      className={`${cardClass(card)} ${isDragging ? 'drag-source' : ''} ${dropTarget ? 'card-drop-target' : ''}`}
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        className="card-content"
        aria-label={`Open task ${card.title}`}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !disabled && !isDragging) {
            event.preventDefault()
            onEdit()
          }
        }}
      >
        <CardContent card={card} labels={labels} timing={timing} />
      </div>
      {onPlan && !timing && !card.completed_at && (
        <button
          type="button"
          className="icon-button plan-task"
          aria-label={`Plan ${card.title} in the next free time`}
          title="Plan in the next free time"
          disabled={disabled}
          onMouseDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onPlan()
          }}
        >
          <ArrowRight aria-hidden="true" />
        </button>
      )}
    </li>
  )
}

export function KanbanColumn({
  column,
  cards,
  labelsForCard,
  timingForCard,
  onPlanCard,
  disabled,
  onEdit,
  onAdd,
  onEditCard,
  onRename,
  dropTarget,
  dragging,
}: Props) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    attributes,
    listeners,
  } = useSortable({
    id: 'column:' + column.id,
    disabled,
    transition: { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    data: { kind: 'column', columnId: column.id, label: column.title },
  })
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: 'drop:' + column.id,
    disabled,
    data: { kind: 'drop', columnId: column.id, label: column.title },
  })
  return (
    <section
      ref={setNodeRef}
      style={{
        transform: isDragging ? undefined : CSS.Translate.toString(transform),
        transition,
      }}
      className={`kanban-column ${isDragging ? 'column-drag-source' : ''}`}
      aria-label={column.title}
    >
      <header className="column-header">
        <button
          ref={setActivatorNodeRef}
          className="icon-button drag-handle"
          disabled={disabled}
          {...attributes}
          {...listeners}
          aria-label={`Drag column ${column.title}`}
        >
          <GripVertical aria-hidden="true" />
        </button>
        <h3>
          <Rename
            value={column.title}
            label="Column name"
            disabled={disabled}
            onSave={onRename}
          />
        </h3>
        <span className="count" aria-label={`${cards.length} tasks`}>
          {cards.length}
        </span>
        <details className="column-options">
          <summary aria-label={`Options for ${column.title}`}>
            <MoreHorizontal aria-hidden="true" />
          </summary>
          <button
            className="text-button"
            disabled={disabled}
            onClick={(event) => {
              event.currentTarget.closest('details')?.removeAttribute('open')
              onEdit()
            }}
          >
            Column settings
          </button>
        </details>
      </header>
      <div
        ref={setDropRef}
        className={`column-dropzone ${dragging && (isOver || dropTarget === 'drop:' + column.id) ? 'drop-target' : ''}`}
      >
        <SortableContext
          items={cards.map((card) => 'card:' + card.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="task-list">
            {cards.map((card) => (
              <TaskCard
                key={card.id}
                card={card}
                labels={labelsForCard(card)}
                timing={timingForCard(card)}
                disabled={disabled}
                dropTarget={dropTarget === 'card:' + card.id}
                onEdit={() => onEditCard(card)}
                onPlan={onPlanCard && (() => onPlanCard(card))}
              />
            ))}
          </ul>
        </SortableContext>
        {!cards.length && <p className="column-empty">No tasks</p>}
      </div>
      <button className="add-task" disabled={disabled} onClick={onAdd}>
        <Plus aria-hidden="true" />
        Add task<span className="sr-only"> to {column.title}</span>
      </button>
    </section>
  )
}
