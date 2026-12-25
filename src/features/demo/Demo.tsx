import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { AuthContext } from '../auth/auth-context'
import type { AuthState } from '../auth/auth-context'
import './demo.css'

const leave = async () => window.location.assign('/')

/** Opens the sample workspace. Its user exists only in this tab's database. */
export function Demo({
  children,
}: {
  children: (boardId: string) => ReactNode
}) {
  const demo = useQuery({
    queryKey: ['demo'],
    queryFn: async () => (await import('../../lib/demo/database')).startDemo(),
    staleTime: Infinity,
    gcTime: Infinity,
    // The database is in this tab, so it works without a connection.
    networkMode: 'always',
  })
  if (!demo.data)
    return (
      <main className="auth-screen">
        <section className="auth-entry" aria-labelledby="demo-heading">
          <h1 id="demo-heading">Ergon demo</h1>
          {demo.isError ? (
            <p role="alert" className="error">
              The demo could not start in this browser.{' '}
              <button onClick={() => void demo.refetch()}>Try again</button>
            </p>
          ) : (
            <p role="status">Preparing a sample workspace…</p>
          )}
          <a className="demo-link" href="/">
            Back to sign in
          </a>
        </section>
      </main>
    )
  const auth: AuthState = {
    session: {
      user: { id: demo.data.ownerId, user_metadata: { full_name: 'Demo' } },
    } as unknown as Session,
    status: 'ready',
    error: null,
    signIn: leave,
    signOut: leave,
  }
  return (
    <AuthContext.Provider value={auth}>
      <div className="demo">
        <p className="demo-note">
          Demo. Changes stay in this tab and are lost when you reload.{' '}
          <a href="/">Sign in to keep your work</a>
        </p>
        {children(demo.data.boardId)}
      </div>
    </AuthContext.Provider>
  )
}
