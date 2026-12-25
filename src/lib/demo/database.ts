import { PGlite } from '@electric-sql/pglite'
import type { Transaction } from '@electric-sql/pglite'
import { demoBoardTitle, demoWorkspace } from '../../domain/demo'

/**
 * The demo's stand-in for Supabase: PostgreSQL in memory, built from the same
 * migrations, so the same constraints and row-level security apply. Nothing is
 * sent to a server or written to disk.
 */
const migrations = import.meta.glob<string>(
  '../../../supabase/migrations/*.sql',
  { query: '?raw', import: 'default', eager: true },
)
const ownerId = crypto.randomUUID()

async function open() {
  const db = new PGlite()
  // The parts of Supabase that the migrations rely on.
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    insert into auth.users values ('${ownerId}');
  `)
  for (const name of Object.keys(migrations).sort())
    await db.exec(migrations[name]!)
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  await call(db, 'import_workspace', {
    p_data: demoWorkspace(Date.now(), timezone),
  })
  const preferences = {
    p_version: 0,
    p_week_starts_on: 1,
    p_calendar_view: 'week',
  }
  await call(db, 'save_calendar_preferences', {
    ...preferences,
    p_timezone: timezone,
  }).catch(() =>
    // PostgreSQL does not know every timezone name a browser can report.
    call(db, 'save_calendar_preferences', {
      ...preferences,
      p_timezone: 'UTC',
    }),
  )
  return db
}
let database: Promise<PGlite> | null = null
function getDatabase() {
  database ??= open().catch((error: unknown) => {
    database = null
    throw error
  })
  return database
}

/** Runs as the signed-in demo user, never as the database's own superuser. */
function asUser<T>(db: PGlite, run: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [
      ownerId,
    ])
    await tx.exec('set local role authenticated')
    return run(tx)
  })
}

const identifier = /^[a-z][a-z_]*$/
function call(db: PGlite, name: string, args: Record<string, unknown>) {
  const names = Object.keys(args)
  if (![name, ...names].every((value) => identifier.test(value)))
    throw new Error('Unsupported demo request')
  return asUser(db, async (tx) => {
    const { rows } = await tx.query<{ result: unknown }>(
      `select public.${name}(${names.map((key, index) => `${key} => $${index + 1}`).join(', ')}) as result`,
      Object.values(args),
    )
    // PostgREST answers null for functions that return void.
    return rows[0]?.result === '' ? null : (rows[0]?.result ?? null)
  })
}

function listBoards(db: PGlite) {
  return asUser(db, async (tx) => {
    const { rows } = await tx.query<{ board: { id: string; title: string } }>(
      'select to_jsonb(b) as board from public.boards b order by created_at desc, title desc',
    )
    return rows.map((row) => row.board)
  })
}

export async function startDemo() {
  const boards = await listBoards(await getDatabase())
  const board = boards.find((item) => item.title === demoBoardTitle)
  if (!board) throw new Error('The sample board is missing')
  return { ownerId, boardId: board.id }
}

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

/** Answers the Supabase client's requests in the shape PostgREST uses. */
export async function demoFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const { pathname } = new URL(input instanceof Request ? input.url : input)
  try {
    const db = await getDatabase()
    if (pathname === '/rest/v1/boards') return respond(await listBoards(db))
    const name = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(pathname)?.[1]
    if (!name) return respond({ message: 'Not available in the demo' }, 404)
    const body = typeof init?.body === 'string' ? init.body : '{}'
    return respond(
      await call(db, name, JSON.parse(body) as Record<string, unknown>),
    )
  } catch (error) {
    const { code = '', message = 'The demo database failed' } = error as {
      code?: string
      message?: string
    }
    return respond(
      { code, message, details: null, hint: null },
      code === 'PT409' ? 409 : 400,
    )
  }
}
