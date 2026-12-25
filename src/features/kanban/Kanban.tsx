import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type {
  CollisionDetection,
  DragEndEvent,
  DragMoveEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { MoreHorizontal, Plus, Settings, Tags } from 'lucide-react'
import { Menu } from '../../app/Menu'
import type { Shell } from '../../app/shell'
import { AddTask } from './AddTask'
import { BoardFilters } from './BoardFilters'
import { Rename } from '../../app/Rename'
import type { Board, Card, Column, Command } from '../../domain/kanban'
import { ConflictError } from './api'
import { Editor } from './Editor'
import type { EditorState } from './Editor'
import { cardClass, cardSize } from './appearance'
import { CardContent, KanbanColumn } from './KanbanColumn'
import { useBoard } from './useBoard'
import { cardState, useDayPlan } from './useDayPlan'
import { droppedMinutes, previewAt } from './dayDrop'
import type { DropPreview } from './dayDrop'
import { TodayDrop } from './TodayDrop'
import { Labels } from './Labels'
import { emptyTaskFilters, filterTasks } from '../../domain/task-filters'
import { Sharing } from '../boards/Sharing'
import { isDemo } from '../../lib/supabase'
import { BoardViewer } from './BoardViewer'

const Today = lazy(() =>
  import('../timetable/Timetable').then((module) => ({
    default: module.Timetable,
  })),
)

const collisionDetection: CollisionDetection = (args) => {
  const columnDrag = args.active.data.current?.kind === 'column'
  const filtered = {
    ...args,
    droppableContainers: args.droppableContainers.filter((container) =>
      columnDrag
        ? container.data.current?.kind === 'column'
        : container.data.current?.kind !== 'column',
    ),
  }
  if (columnDrag) return closestCenter(filtered)
  const hits = pointerWithin(filtered)
  const cardHit = hits.find(
    (hit) => String(hit.id).startsWith('card:') && hit.id !== args.active.id,
  )
  return cardHit
    ? [cardHit]
    : hits.length
      ? hits
      : closestCorners({
          ...filtered,
          // Only a deliberate drop over today plans a task.
          droppableContainers: filtered.droppableContainers.filter(
            (container) => container.id !== 'today',
          ),
        })
}

export function Kanban({
  ownerId,
  boardId,
  boardPreview,
  onBack,
  shell,
  readOnly = false,
  shared = false,
}: {
  ownerId: string
  boardId: string
  boardPreview: Board | undefined
  onBack: () => void
  shell: Shell
  readOnly?: boolean
  shared?: boolean
}) {
  const { query, mutation } = useBoard(ownerId, boardId)
  const { ready, timingForCard, slotFor, plan, message } = useDayPlan(
    ownerId,
    !shared,
  )
  const [preview, setPreview] = useState<DropPreview | null>(null)
  const [keyboardDrag, setKeyboardDrag] = useState(false)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [dragColumn, setDragColumn] = useState<Column | null>(null)
  const [sorting, setSorting] = useState(false)
  const dropTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [dragCard, setDragCard] = useState<Card | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [reducedMotion, setReducedMotion] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [manageLabels, setManageLabels] = useState(false)
  const [filters, setFilters] = useState(emptyTaskFilters)
  const [showArchived, setShowArchived] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => () => clearTimeout(dropTimer.current), [])
  function finishDrag() {
    setDragCard(null)
    setDragColumn(null)
    setDropTarget(null)
    setPreview(null)
    clearTimeout(dropTimer.current)
    dropTimer.current = setTimeout(
      () => setSorting(false),
      reducedMotion ? 0 : 240,
    )
  }
  function openEditor(next: EditorState) {
    returnFocus.current = document.activeElement as HTMLElement
    mutation.reset()
    setEditor(next)
  }
  function closeEditor() {
    setEditor(null)
    setManageLabels(false)
    requestAnimationFrame(() => {
      const target = returnFocus.current
      if (target?.isConnected) target.focus()
      else heading.current?.focus()
    })
  }
  async function send(command: Command, version: number) {
    await mutation.mutateAsync({ command, version })
    if (command.kind === 'deleteBoard') onBack()
  }
  function act(command: Command) {
    if (query.data) void send(command, query.data.board.version).catch(() => {})
  }
  if (!query.data || (shared && query.isError))
    return (
      <section className="live-board" aria-labelledby="live-board-heading">
        <header className="workspace-header board-header">
          {shell.home}
          <h1 id="live-board-heading">{boardPreview?.title}</h1>
          {shell.switcher}
          {shell.nav}
          <span className="header-space" />
          {shell.account}
        </header>
        <div
          className="board-canvas"
          data-background={boardPreview?.background}
        >
          {query.isError && (
            <>
              <p role="alert">{query.error.message}</p>
              <button onClick={() => void query.refetch()}>Try again</button>
              <button className="button-secondary" onClick={onBack}>
                Back to boards
              </button>
            </>
          )}
        </div>
      </section>
    )
  const snapshot = query.data
  const { board, columns, cards } = snapshot
  const isOwner = board.owner_id === ownerId
  if (readOnly) return <BoardViewer snapshot={snapshot} shell={shell} />
  const disabled =
    mutation.isPending ||
    Boolean(board.archived_at) ||
    Boolean(editor) ||
    manageLabels
  // A deleted label cannot leave an invisible active filter behind.
  const labelId = snapshot.labels.some((label) => label.id === filters.labelId)
    ? filters.labelId
    : ''
  const matchingCards = filterTasks(snapshot, { ...filters, labelId })
  const visibleCards = matchingCards.filter((card) => !card.archived_at)
  const filtering = Boolean(
    filters.search.trim() || labelId || filters.priority || filters.completion,
  )
  function labelsForCard(card: Card) {
    const ids = new Set(
      snapshot.cardLabels
        .filter((link) => link.card_id === card.id)
        .map((link) => link.label_id),
    )
    return snapshot.labels.filter((label) => ids.has(label.id))
  }
  function onDragMove(event: DragMoveEvent) {
    const card = cards.find((card) => event.active.id === 'card:' + card.id)
    let next: DropPreview | null = null
    if (event.over?.id === 'today' && card && !card.completed_at) {
      const minutes = droppedMinutes(event)
      const slot = minutes === undefined ? null : slotFor(card, minutes)
      next = slot && previewAt(slot.time, card)
    }
    setPreview((current) =>
      current?.time === next?.time && current?.box.top === next?.box.top
        ? current
        : next,
    )
  }
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    finishDrag()
    if (over?.id === 'today') {
      const card = cards.find((card) => active.id === 'card:' + card.id)
      if (card && !card.completed_at && !disabled)
        plan(card, droppedMinutes(event))
      return
    }
    if (!over || active.id === over.id || disabled) return
    const source = active.data.current
    const target = over.data.current
    if (source?.kind === 'column') {
      const from = columns.findIndex((column) => column.id === source.columnId)
      const to = columns.findIndex((column) => column.id === target?.columnId)
      if (to < 0 || from === to) return
      act({
        kind: 'moveColumn',
        id: source.columnId,
        beforeId: from < to ? (columns[to + 1]?.id ?? null) : columns[to]!.id,
      })
    } else if (source?.kind === 'card' && target?.columnId) {
      let beforeId = target.kind === 'card' ? target.cardId : null
      const list = cards
        .filter(
          (card) => !card.archived_at && card.column_id === target.columnId,
        )
        .sort((a, b) => a.position - b.position)
      const from = list.findIndex((card) => card.id === source.cardId)
      const to = list.findIndex((card) => card.id === beforeId)
      if (from >= 0 && to > from) beforeId = list[to + 1]?.id ?? null
      act({
        kind: 'moveCard',
        id: source.cardId,
        columnId: target.columnId,
        beforeId,
      })
    }
  }
  return (
    <section className="live-board" aria-labelledby="live-board-heading">
      <header className="workspace-header board-header">
        {shell.home}
        <h1 id="live-board-heading" ref={heading} tabIndex={-1}>
          <Rename
            value={board.title}
            label="Board name"
            disabled={
              !isOwner || mutation.isPending || Boolean(editor) || manageLabels
            }
            onSave={(title) =>
              send(
                {
                  kind: 'saveBoard',
                  title,
                  archived: Boolean(board.archived_at),
                },
                board.version,
              )
            }
          />
        </h1>
        {board.archived_at && <span className="quiet-badge">Archived</span>}
        {shell.switcher}
        {shell.nav}
        <span className="header-space" />
        {filtering && (
          <span className="muted board-filter-status" aria-live="polite">
            {visibleCards.length} of{' '}
            {cards.filter((card) => !card.archived_at).length} tasks
          </span>
        )}
        <AddTask
          column={columns[0]}
          disabled={Boolean(board.archived_at)}
          busy={mutation.isPending}
          onAdd={(command) => send(command, board.version)}
        />
        <Menu
          label="Board options"
          icon={
            <>
              <MoreHorizontal aria-hidden="true" />
              {filtering && <span className="menu-dot" aria-hidden="true" />}
            </>
          }
        >
          <BoardFilters
            value={{ ...filters, labelId }}
            labels={snapshot.labels}
            visibleCount={visibleCards.length}
            totalCount={cards.filter((card) => !card.archived_at).length}
            onChange={setFilters}
          />
          <button
            className="menu-item"
            disabled={disabled}
            onClick={() => {
              returnFocus.current = document.activeElement as HTMLElement
              mutation.reset()
              setManageLabels(true)
            }}
          >
            <Tags aria-hidden="true" />
            Manage labels
          </button>
          {isOwner && !isDemo && (
            <Sharing board={board} onSaved={() => query.refetch()} />
          )}
          {isOwner && (
            <button
              className="menu-item"
              disabled={mutation.isPending}
              onClick={() =>
                openEditor({ kind: 'board', version: board.version })
              }
            >
              <Settings aria-hidden="true" />
              Board settings
            </button>
          )}
        </Menu>
        {shell.account}
      </header>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        // The default overshoots the next column on narrow screens.
        autoScroll={{ acceleration: 2, threshold: { x: 0.1, y: 0.2 } }}
        onDragStart={({ active, activatorEvent }) => {
          setKeyboardDrag(activatorEvent instanceof KeyboardEvent)
          clearTimeout(dropTimer.current)
          setSorting(true)
          setDragColumn(
            columns.find((column) => active.id === 'column:' + column.id) ??
              null,
          )
          const card = cards.find((card) => active.id === 'card:' + card.id)
          setDragCard(card ?? null)
        }}
        onDragMove={onDragMove}
        onDragOver={({ over }) => setDropTarget(over ? String(over.id) : null)}
        onDragCancel={finishDrag}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) =>
              `Picked up ${active.data.current?.label}.`,
            onDragOver: ({ active, over }) =>
              over
                ? `${active.data.current?.label} moved over ${over.data.current?.label}.`
                : `${active.data.current?.label} is outside a drop target.`,
            onDragEnd: ({ active, over }) =>
              over
                ? `Dropped ${active.data.current?.label} at ${over.data.current?.label}.`
                : `Movement of ${active.data.current?.label} cancelled.`,
            onDragCancel: ({ active }) =>
              `Movement of ${active.data.current?.label} cancelled.`,
          },
          screenReaderInstructions: {
            draggable:
              'Focus a card and press Space to pick it up, arrow keys to move, Space to drop, or Escape to cancel. Press Enter to edit a card, then choose Placement for the movement form. Column names can be clicked to rename.',
          },
        }}
      >
        <div className="plan">
          <div className="board-canvas" data-background={board.background}>
            {mutation.error && !editor && !manageLabels && (
              <div role="alert" className="error">
                {mutation.error.message}
              </div>
            )}
            {query.isError && (
              <p role="alert" className="error">
                Could not refresh the board.{' '}
                <button
                  className="text-button"
                  onClick={() => void query.refetch()}
                >
                  Try again
                </button>
              </p>
            )}
            {message && (
              <p role="status" className="plan-message">
                {message}
              </p>
            )}
            {mutation.isPending && (
              <p role="status" className="save-status">
                Saving changes…
              </p>
            )}
            {manageLabels && (
              <Labels
                snapshot={snapshot}
                pending={mutation.isPending}
                error={mutation.error}
                onSubmit={send}
                onClose={closeEditor}
                onReset={() => mutation.reset()}
              />
            )}
            {filtering && !visibleCards.length && (
              <p className="preview-note">
                No tasks match your search and filters.
              </p>
            )}
            {editor && (
              <Editor
                key={`${editor.kind}-${editor.version}`}
                editor={editor}
                snapshot={snapshot}
                pending={mutation.isPending}
                onSubmit={send}
                onClose={closeEditor}
                error={mutation.error}
                onReview={
                  mutation.error instanceof ConflictError
                    ? () => {
                        closeEditor()
                        mutation.reset()
                      }
                    : null
                }
                onPlacement={() => {
                  if (editor.kind === 'card' && editor.card)
                    setEditor({
                      kind: 'move',
                      version: editor.version,
                      card: editor.card,
                    })
                }}
              />
            )}
            {board.archived_at && (
              <p className="preview-note">
                Restore this board through Board settings to make changes.
              </p>
            )}
            <SortableContext
              items={columns.map((column) => 'column:' + column.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div
                className={`kanban-grid live-grid ${sorting ? 'is-sorting' : ''}`}
                role="group"
                aria-label="Board columns"
                tabIndex={0}
              >
                {columns.map((column) => (
                  <KanbanColumn
                    key={column.id}
                    column={column}
                    labelsForCard={labelsForCard}
                    timingForCard={timingForCard}
                    onPlanCard={ready ? (card) => plan(card) : undefined}
                    dragging={Boolean(dragCard)}
                    dropTarget={dropTarget}
                    cards={visibleCards
                      .filter((card) => card.column_id === column.id)
                      .sort((a, b) => a.position - b.position)}
                    disabled={disabled}
                    onEdit={() =>
                      openEditor({
                        kind: 'column',
                        version: board.version,
                        column,
                      })
                    }
                    onAdd={() =>
                      openEditor({
                        kind: 'card',
                        version: board.version,
                        columnId: column.id,
                        card: null,
                      })
                    }
                    onEditCard={(card) =>
                      openEditor({
                        kind: 'card',
                        version: board.version,
                        columnId: column.id,
                        card,
                      })
                    }
                    onRename={(title) =>
                      send(
                        { kind: 'saveColumn', id: column.id, title },
                        board.version,
                      )
                    }
                  />
                ))}
                <button
                  className="add-column-tile"
                  title="Add column"
                  disabled={disabled}
                  onClick={() =>
                    openEditor({
                      kind: 'column',
                      version: board.version,
                      column: null,
                    })
                  }
                >
                  <Plus aria-hidden="true" />
                  <span className="sr-only">Add column</span>
                </button>
              </div>
            </SortableContext>
            <DragOverlay
              dropAnimation={
                reducedMotion
                  ? null
                  : {
                      duration: 220,
                      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
                      sideEffects: defaultDropAnimationSideEffects({
                        styles: { active: { opacity: '0' } },
                      }),
                    }
              }
            >
              {dragColumn ? (
                <section
                  className="kanban-column column-drag-preview"
                  aria-hidden="true"
                >
                  <header className="column-header">
                    <h3>{dragColumn.title}</h3>
                    <span className="count">
                      {
                        visibleCards.filter(
                          (card) => card.column_id === dragColumn.id,
                        ).length
                      }
                    </span>
                  </header>
                  <div className="column-dropzone">
                    <ul className="task-list">
                      {visibleCards
                        .filter((card) => card.column_id === dragColumn.id)
                        .sort((a, b) => a.position - b.position)
                        .map((card) => (
                          <li
                            className={cardClass(card)}
                            data-state={cardState(card, timingForCard(card))}
                            style={cardSize(card)}
                            key={card.id}
                          >
                            <CardContent
                              card={card}
                              labels={labelsForCard(card)}
                              timing={timingForCard(card)}
                            />
                          </li>
                        ))}
                    </ul>
                  </div>
                </section>
              ) : (
                dragCard && (
                  <div
                    className={`${cardClass(dragCard)} drag-preview ${preview ? 'is-placed' : ''}`}
                    style={cardSize(dragCard)}
                    data-state={cardState(dragCard, timingForCard(dragCard))}
                    aria-hidden="true"
                  >
                    <CardContent
                      card={dragCard}
                      labels={labelsForCard(dragCard)}
                      timing={timingForCard(dragCard)}
                    />
                  </div>
                )
              )}
            </DragOverlay>
            {!columns.length && (
              <p className="preview-note">
                Add a column to start organising tasks.
              </p>
            )}
            <section className="archived-tasks">
              <button
                className="text-button"
                aria-expanded={showArchived}
                onClick={() => setShowArchived(!showArchived)}
              >
                Archived tasks (
                {matchingCards.filter((card) => card.archived_at).length})
              </button>
              {showArchived && (
                <ul className="board-list">
                  {matchingCards
                    .filter((card) => card.archived_at)
                    .map((card) => (
                      <li key={card.id}>
                        <button
                          className="text-button"
                          aria-label={`Open archived task ${card.title}`}
                          disabled={disabled}
                          onClick={() =>
                            openEditor({
                              kind: 'card',
                              version: board.version,
                              columnId: card.column_id,
                              card,
                            })
                          }
                        >
                          {card.title}
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </div>
          {!shared && (
            <TodayDrop
              disabled={keyboardDrag || Boolean(dragColumn)}
              preview={preview}
            >
              <Suspense fallback={<div className="today-panel" />}>
                <Today ownerId={ownerId} panel />
              </Suspense>
            </TodayDrop>
          )}
        </div>
      </DndContext>
    </section>
  )
}
