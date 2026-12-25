import { lazy, Suspense, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Archive, ChevronDown, Columns3, LogOut, Moon, Sun } from 'lucide-react'
import { GitHubIcon } from '../features/auth/GitHubIcon'
import { AuthGate } from '../features/auth/AuthGate'
import { useAuth } from '../features/auth/auth-context'
import { Boards } from '../features/boards/Boards'
import { listBoards } from '../features/boards/api'
import { Portability } from '../features/portability/Portability'
import { Kanban } from '../features/kanban/Kanban'
import { Focus } from '../features/focus/Focus'
const Timetable = lazy(() =>
  import('../features/timetable/Timetable').then((module) => ({
    default: module.Timetable,
  })),
)
import { BrandMark } from './BrandMark'
import { ColourPicker } from './ColourPicker'
import { Menu } from './Menu'
import type { Shell } from './shell'
import { isDemo, shareToken } from '../lib/supabase'
import { Demo } from '../features/demo/Demo'
import { SharedBoard } from '../features/boards/SharedBoard'

function Workspace({ firstBoardId = null }: { firstBoardId?: string | null }) {
  const { session, signOut } = useAuth()
  const ownerId = session!.user.id
  const [page, setPage] = useState<
    'boards' | 'archive' | 'plan' | 'week' | 'focus'
  >(firstBoardId ? 'plan' : 'boards')
  const [boardId, setBoardId] = useState(firstBoardId)
  const [pending, setPending] = useState(false)
  const [dark, setDark] = useState(
    () => localStorage.getItem('ergon-theme') === 'dark',
  )
  const query = useQuery({
    queryKey: ['boards', ownerId],
    queryFn: () => listBoards(ownerId),
  })
  const boards = query.data ?? []
  const activeBoards = boards.filter((board) => !board.archived_at)
  const metadata = session!.user.user_metadata
  const name =
    metadata?.full_name ??
    metadata?.user_name ??
    session!.user.email ??
    'GitHub account'
  const avatar =
    typeof metadata?.avatar_url === 'string' ? metadata.avatar_url : null
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('ergon-theme', dark ? 'dark' : 'light')
  }, [dark])
  function openBoard(id: string) {
    setBoardId(id)
    setPage('plan')
  }
  function openPlan() {
    const board =
      boards.find((board) => board.id === boardId) ?? activeBoards[0]
    if (board) openBoard(board.id)
    else setPage('boards')
  }
  async function logout() {
    setPending(true)
    try {
      await signOut()
    } finally {
      setPending(false)
    }
  }
  const picture = avatar ? (
    <img
      className="profile-avatar"
      src={avatar}
      alt="GitHub profile"
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className="profile-avatar">
      <GitHubIcon />
    </span>
  )
  const shell: Shell = {
    home: (
      <button
        className="brand"
        aria-label="All boards"
        title="All boards"
        onClick={() => setPage('boards')}
      >
        <BrandMark />
      </button>
    ),
    switcher: (
      <Menu label="Switch board" icon={<ChevronDown aria-hidden="true" />}>
        {activeBoards.map((board) => (
          <button
            className="menu-item"
            key={board.id}
            aria-current={board.id === boardId ? 'page' : undefined}
            onClick={() => openBoard(board.id)}
          >
            {board.title}
          </button>
        ))}
        <hr />
        <button className="menu-item" onClick={() => setPage('boards')}>
          <Columns3 aria-hidden="true" />
          Boards
        </button>
        <button className="menu-item" onClick={() => setPage('archive')}>
          <Archive aria-hidden="true" />
          Archived boards
        </button>
      </Menu>
    ),
    nav: (
      <nav className="view-nav" aria-label="Views">
        <button
          aria-current={page === 'plan' ? 'page' : undefined}
          onClick={openPlan}
        >
          Plan
        </button>
        <button
          aria-current={page === 'week' ? 'page' : undefined}
          onClick={() => setPage('week')}
        >
          Week
        </button>
        <button
          aria-current={page === 'focus' ? 'page' : undefined}
          onClick={() => setPage('focus')}
        >
          Focus
        </button>
      </nav>
    ),
    account: (
      <Menu label="Account" icon={picture}>
        <div className="menu-profile">
          <span aria-hidden="true">{picture}</span>
          <strong>{String(name)}</strong>
        </div>
        <ColourPicker />
        <hr />
        <button
          className="menu-item"
          onClick={() => setDark(!dark)}
          aria-label={dark ? 'Use light mode' : 'Use dark mode'}
        >
          {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        <Portability ownerId={ownerId} />
        <button
          className="menu-item"
          disabled={pending}
          onClick={() => void logout()}
        >
          <LogOut aria-hidden="true" />
          {isDemo ? 'Leave demo' : 'Sign out'}
        </button>
      </Menu>
    ),
  }
  const archived = page === 'archive'
  return (
    <div className="app-layout">
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <main
        id="workspace"
        className={`workspace ${page === 'boards' || page === 'archive' ? '' : 'board-workspace'}`}
        tabIndex={-1}
      >
        {page === 'week' ? (
          <Suspense fallback={<p role="status">Loading week…</p>}>
            <Timetable ownerId={ownerId} shell={shell} />
          </Suspense>
        ) : page === 'focus' ? (
          <Focus ownerId={ownerId} shell={shell} onPlan={openPlan} />
        ) : page === 'plan' && boardId ? (
          <Kanban
            key={boardId}
            ownerId={ownerId}
            boardId={boardId}
            boardPreview={boards.find((board) => board.id === boardId)}
            shell={shell}
            onBack={() => {
              setBoardId(null)
              setPage('boards')
            }}
          />
        ) : (
          <>
            <header className="workspace-header">
              {shell.home}
              <h1>{archived ? 'Archive' : 'Boards'}</h1>
              {shell.nav}
              <span className="header-space" />
              {shell.account}
            </header>
            <div className="workspace-content">
              {query.isError && (
                <p role="alert" className="error">
                  Unable to load boards.{' '}
                  <button onClick={() => void query.refetch()}>
                    Try again
                  </button>
                </p>
              )}
              <Boards
                ownerId={ownerId}
                boards={boards.filter(
                  (board) => Boolean(board.archived_at) === archived,
                )}
                archived={archived}
                onSelect={openBoard}
              />
              <button
                className="text-button archive-link"
                onClick={() => setPage(archived ? 'boards' : 'archive')}
              >
                {archived ? 'Back to boards' : 'Archived boards'}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export function App() {
  if (shareToken) return <SharedBoard />
  if (isDemo)
    return <Demo>{(boardId) => <Workspace firstBoardId={boardId} />}</Demo>
  return (
    <AuthGate>
      <Workspace />
    </AuthGate>
  )
}
