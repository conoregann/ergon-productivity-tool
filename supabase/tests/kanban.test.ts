import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'

const db = new PGlite()
const alice = '00000000-0000-0000-0000-000000000001'
const bob = '00000000-0000-0000-0000-000000000002'
let board: string
let columns: { id: string; position: number }[]
async function revision() {
  return (
    await db.query<{ version: number }>(
      'select version from public.boards where id = $1',
      [board],
    )
  ).rows[0]!.version
}
async function rpc(name: string, args: unknown[]) {
  return db.query<{ result: unknown }>(
    `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as result`,
    args,
  )
}
async function addCard(column = columns[0]!.id, title = 'Task') {
  return (await rpc('create_card', [board, await revision(), column, title]))
    .rows[0]!.result as string
}
beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    insert into auth.users values ('${alice}'), ('${bob}');
  `)
  for (const name of (await readdir(new URL('../migrations/', import.meta.url)))
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    await db.exec(
      await readFile(new URL('../migrations/' + name, import.meta.url), 'utf8'),
    )
  }
})
beforeEach(async () => {
  await db.exec(
    `reset role; insert into auth.users values ('${alice}'), ('${bob}') on conflict do nothing; set role authenticated; set request.jwt.claim.sub = '${alice}';`,
  )
  board = (await rpc('create_board', ['Work'])).rows[0]!.result as string
  columns = (
    await db.query<{ id: string; position: number }>(
      'select id, position from public.columns where board_id = $1 order by position',
      [board],
    )
  ).rows
})
afterAll(() => db.close())

it('creates default columns atomically and rolls back invalid input', async () => {
  expect(columns.map((c) => c.position)).toEqual([0, 1, 2])
  const before = (await db.query('select id from public.boards')).rows
  await expect(rpc('create_board', [' '])).rejects.toThrow(/check constraint/)
  expect((await db.query('select id from public.boards')).rows).toEqual(before)
})
it('moves cards across columns and within a column with contiguous ordering', async () => {
  const a = await addCard()
  const b = await addCard()
  const c = await addCard()
  await rpc('move_card', [board, await revision(), c, columns[0]!.id, a])
  let rows = (
    await db.query<{ id: string; position: number }>(
      'select id, position from public.cards where board_id = $1 order by position',
      [board],
    )
  ).rows
  expect(rows.map((row) => row.id)).toEqual([c, a, b])
  expect(rows.map((row) => row.position)).toEqual([0, 1, 2])
  await rpc('move_card', [board, await revision(), a, columns[1]!.id, null])
  rows = (
    await db.query<{ id: string; position: number }>(
      'select id, position from public.cards where column_id = $1 order by position',
      [columns[0]!.id],
    )
  ).rows
  expect(rows.map((row) => row.id)).toEqual([c, b])
  expect(rows.map((row) => row.position)).toEqual([0, 1])
  expect(
    (
      await db.query(
        'select column_id, position from public.cards where id = $1',
        [a],
      )
    ).rows,
  ).toEqual([{ column_id: columns[1]!.id, position: 0 }])
})
it('rejects stale edits and rolls back an invalid move completely', async () => {
  const card = await addCard()
  const stale = await revision()
  await rpc('save_card', [
    board,
    stale,
    card,
    'Updated',
    '',
    null,
    false,
    false,
  ])
  await expect(
    rpc('move_card', [board, stale, card, columns[1]!.id]),
  ).rejects.toThrow(/Board changed/)
  const before = (await rpc('get_board_snapshot', [board])).rows
  await expect(
    rpc('move_card', [
      board,
      await revision(),
      card,
      columns[1]!.id,
      '11111111-1111-1111-1111-111111111111',
    ]),
  ).rejects.toThrow(/Destination card/)
  expect((await rpc('get_board_snapshot', [board])).rows).toEqual(before)
})
it('rejects cross-board targets and cannot expose or mutate another user board', async () => {
  const card = await addCard()
  const other = (await rpc('create_board', ['Other'])).rows[0]!.result
  const foreignColumn = (
    await db.query<{ id: string }>(
      'select id from public.columns where board_id = $1 limit 1',
      [other],
    )
  ).rows[0]!.id
  await expect(
    rpc('move_card', [board, await revision(), card, foreignColumn]),
  ).rejects.toThrow(/Destination column/)
  const version = await revision()
  await db.exec(`set request.jwt.claim.sub = '${bob}';`)
  expect((await rpc('get_board_snapshot', [board])).rows[0]!.result).toBeNull()
  await expect(
    rpc('save_board', [board, version, 'Stolen', false]),
  ).rejects.toThrow(/Board unavailable/)
  await expect(
    rpc('create_card', [board, version, columns[0]!.id, 'Stolen']),
  ).rejects.toThrow(/Board unavailable/)
})
it('reorders columns and refuses deleting columns containing archived cards', async () => {
  await rpc('move_column', [
    board,
    await revision(),
    columns[2]!.id,
    columns[0]!.id,
  ])
  expect(
    (
      await db.query<{ id: string }>(
        'select id from public.columns where board_id = $1 order by position',
        [board],
      )
    ).rows.map((row) => row.id),
  ).toEqual([columns[2]!.id, columns[0]!.id, columns[1]!.id])
  const card = await addCard()
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Task',
    '',
    null,
    false,
    true,
  ])
  await expect(
    rpc('delete_column', [board, await revision(), columns[0]!.id]),
  ).rejects.toThrow(/including archived cards/)
  await rpc('delete_column', [board, await revision(), columns[1]!.id])
  expect(
    (
      await db.query<{ position: number }>(
        'select position from public.columns where board_id = $1 order by position',
        [board],
      )
    ).rows.map((row) => row.position),
  ).toEqual([0, 1])
})
it('keeps archived card positions valid, restores cards, and preserves completion history', async () => {
  const card = await addCard()
  await addCard()
  await db.query(
    `insert into public.scheduled_sessions (card_id, starts_at, ends_at) values ($1, now(), now() + interval '1 hour')`,
    [card],
  )
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Task',
    '',
    '2026-10-09',
    true,
    true,
  ])
  await addCard()
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Task',
    '',
    '2026-10-09',
    true,
    false,
  ])
  expect(
    (
      await db.query(
        'select * from public.scheduled_sessions where card_id = $1',
        [card],
      )
    ).rows,
  ).toHaveLength(1)
  expect(
    (
      await db.query<{ completed_at: unknown; archived_at: null }>(
        'select completed_at, archived_at from public.cards where id = $1',
        [card],
      )
    ).rows[0]?.archived_at,
  ).toBeNull()
  expect(
    (
      await db.query<{ completed_at: unknown }>(
        'select completed_at from public.cards where id = $1',
        [card],
      )
    ).rows[0]?.completed_at,
  ).not.toBeNull()
})
it('blocks archived board writes and permits explicit restoration', async () => {
  await rpc('save_board', [board, await revision(), 'Work', true])
  await expect(
    rpc('create_column', [board, await revision(), 'Blocked']),
  ).rejects.toThrow(/Board is archived/)
  await rpc('save_board', [board, await revision(), 'Restored', false])
  await rpc('create_column', [board, await revision(), 'Allowed'])
  expect(
    (
      await db.query('select id from public.columns where board_id = $1', [
        board,
      ])
    ).rows,
  ).toHaveLength(4)
})
it('deletes cards transactionally and keeps positions contiguous', async () => {
  const a = await addCard()
  const b = await addCard()
  const c = await addCard()
  await rpc('delete_card', [board, await revision(), b])
  expect(
    (
      await db.query(
        'select id, position from public.cards where board_id = $1 order by position',
        [board],
      )
    ).rows,
  ).toEqual([
    { id: a, position: 0 },
    { id: c, position: 1 },
  ])
})
it('denies anonymous RPC access', async () => {
  await db.exec('reset role; set role anon;')
  await expect(rpc('create_board', ['Anonymous'])).rejects.toThrow(
    /permission denied/,
  )
  await expect(rpc('get_board_snapshot', [board])).rejects.toThrow(
    /permission denied/,
  )
})

it('allows only one competing write at the same revision', async () => {
  const version = await revision()
  const results = await Promise.allSettled([
    rpc('create_column', [board, version, 'First']),
    rpc('create_column', [board, version, 'Second']),
  ])
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1)
  expect(results.filter((result) => result.status === 'rejected')).toHaveLength(
    1,
  )
  await expect(
    rpc('save_board', [board, null, 'Bypass', false]),
  ).rejects.toThrow(/Board changed/)
})

it('allows the restricted auth service to cascade account deletion', async () => {
  await addCard()
  await db.exec(
    `reset role; create role auth_admin; grant usage on schema auth to auth_admin; grant select, delete on auth.users to auth_admin; set role auth_admin;`,
  )
  await expect(
    db.query('delete from auth.users where id = $1', [alice]),
  ).resolves.toBeDefined()
  await db.exec('reset role;')
  expect(
    (
      await db.query('select id from public.boards where owner_id = $1', [
        alice,
      ])
    ).rows,
  ).toHaveLength(0)
})

it('persists priority, rejects invalid tiers atomically, and denies another user editing it', async () => {
  const card = (
    await rpc('create_card', [
      board,
      await revision(),
      columns[0]!.id,
      'Priority task',
      '',
      null,
      'high',
    ])
  ).rows[0]!.result
  const current = await revision()
  await expect(
    rpc('save_card', [
      board,
      current,
      card,
      'Priority task',
      '',
      null,
      false,
      false,
      'invalid',
    ]),
  ).rejects.toThrow(/cards_priority_check/)
  expect(await revision()).toBe(current)
  await rpc('save_card', [
    board,
    current,
    card,
    'Priority task',
    '',
    null,
    false,
    false,
    'urgent',
  ])
  expect(
    (await db.query('select priority from public.cards where id = $1', [card]))
      .rows,
  ).toEqual([{ priority: 'urgent' }])
  const latest = await revision()
  await db.exec(`set request.jwt.claim.sub = '${bob}';`)
  await expect(
    rpc('save_card', [
      board,
      latest,
      card,
      'Forbidden',
      '',
      null,
      false,
      false,
      'low',
    ]),
  ).rejects.toThrow(/Board unavailable/)
})

it.each(['forest', 'orange', 'gold', 'teal', 'grey'])(
  'persists the %s board background preset',
  async (background) => {
    await rpc('save_board', [
      board,
      await revision(),
      'Work',
      false,
      background,
    ])
    const result = await db.query(
      'select background from public.boards where id = $1',
      [board],
    )
    expect(result.rows).toEqual([{ background }])
  },
)

it('persists board background, rejects invalid colours, and isolates appearance writes', async () => {
  const current = await revision()
  await expect(
    rpc('save_board', [board, current, 'Work', false, 'invalid']),
  ).rejects.toThrow(/boards_background_check/)
  expect(await revision()).toBe(current)
  await rpc('save_board', [board, current, 'Work', false, 'lavender'])
  await rpc('save_board', [board, await revision(), 'Renamed', false])
  expect(
    (
      await db.query('select background from public.boards where id = $1', [
        board,
      ])
    ).rows,
  ).toEqual([{ background: 'lavender' }])
  await expect(
    rpc('save_board', [board, current, 'Stale', false, 'rose']),
  ).rejects.toThrow(/Board changed/)
  const latest = await revision()
  await db.exec(`set request.jwt.claim.sub = '${bob}';`)
  await expect(
    rpc('save_board', [board, latest, 'Forbidden', false, 'rose']),
  ).rejects.toThrow(/Board unavailable/)
  await db.exec(`reset role; set role anon;`)
  await expect(
    rpc('save_board', [board, latest, 'Anonymous', false, 'blue']),
  ).rejects.toThrow(/permission denied/)
})

it('saves label assignments atomically, includes them in snapshots, and rejects foreign labels', async () => {
  const label = (
    await rpc('create_label', [board, await revision(), 'Client', '#244e3c'])
  ).rows[0]!.result as string
  const card = (
    await rpc('create_card', [
      board,
      await revision(),
      columns[0]!.id,
      'Labelled',
      '',
      null,
      'high',
      JSON.stringify([label]),
    ])
  ).rows[0]!.result as string
  const snapshot = (await rpc('get_board_snapshot', [board])).rows[0]!
    .result as { labels: { id: string }[]; cardLabels: { label_id: string }[] }
  expect(snapshot.labels.map((item) => item.id)).toEqual([label])
  expect(snapshot.cardLabels.map((item) => item.label_id)).toEqual([label])
  const other = (await rpc('create_board', ['Other'])).rows[0]!.result as string
  const otherVersion = (
    await db.query<{ version: number }>(
      'select version from public.boards where id = $1',
      [other],
    )
  ).rows[0]!.version
  const foreign = (
    await rpc('create_label', [other, otherVersion, 'Foreign', '#244e3c'])
  ).rows[0]!.result
  const before = (await rpc('get_board_snapshot', [board])).rows
  await expect(
    rpc('save_card', [
      board,
      await revision(),
      card,
      'Must roll back',
      '',
      null,
      false,
      false,
      'low',
      JSON.stringify([foreign]),
    ]),
  ).rejects.toThrow(/Label unavailable/)
  expect((await rpc('get_board_snapshot', [board])).rows).toEqual(before)
  await expect(
    rpc('create_card', [
      board,
      await revision(),
      columns[0]!.id,
      'Must roll back',
      '',
      null,
      'none',
      JSON.stringify([foreign]),
    ]),
  ).rejects.toThrow(/Label unavailable/)
  expect((await rpc('get_board_snapshot', [board])).rows).toEqual(before)
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Labelled',
    '',
    null,
    false,
    false,
  ])
  expect(
    (
      await db.query(
        'select label_id from public.card_labels where card_id = $1',
        [card],
      )
    ).rows,
  ).toHaveLength(1)
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Labelled',
    '',
    null,
    false,
    false,
    'high',
    '[]',
  ])
  expect(
    (
      await db.query(
        'select label_id from public.card_labels where card_id = $1',
        [card],
      )
    ).rows,
  ).toHaveLength(0)
})

it('revision-checks label changes, validates input, cascades deletion, and blocks archived writes', async () => {
  const current = await revision()
  const label = (
    await rpc('create_label', [board, current, 'Client', '#244e3c'])
  ).rows[0]!.result
  await expect(
    rpc('save_label', [board, current, label, 'Stale', '#244e3c']),
  ).rejects.toThrow(/Board changed/)
  await expect(
    rpc('create_label', [board, await revision(), 'Client', '#244e3c']),
  ).rejects.toThrow(/unique constraint/)
  await expect(
    rpc('create_label', [board, await revision(), ' ', '#244e3c']),
  ).rejects.toThrow(/check constraint/)
  await expect(
    rpc('save_label', [board, await revision(), label, 'Client', 'invalid']),
  ).rejects.toThrow(/check constraint/)
  await rpc('save_label', [
    board,
    await revision(),
    label,
    'Customer',
    '#123456',
  ])
  await rpc('create_card', [
    board,
    await revision(),
    columns[0]!.id,
    'Task',
    '',
    null,
    'none',
    JSON.stringify([label]),
  ])
  await rpc('delete_label', [board, await revision(), label])
  expect(
    (
      await db.query('select * from public.card_labels where board_id = $1', [
        board,
      ])
    ).rows,
  ).toEqual([])
  expect(
    (await db.query('select * from public.cards where board_id = $1', [board]))
      .rows,
  ).toHaveLength(1)
  await rpc('save_board', [board, await revision(), 'Work', true])
  await expect(
    rpc('create_label', [board, await revision(), 'Blocked', '#244e3c']),
  ).rejects.toThrow(/Board is archived/)
})

it('isolates label RPCs and assignment reads between users and denies anonymous access', async () => {
  const label = (
    await rpc('create_label', [board, await revision(), 'Private', '#244e3c'])
  ).rows[0]!.result
  await rpc('create_card', [
    board,
    await revision(),
    columns[0]!.id,
    'Private task',
    '',
    null,
    'none',
    JSON.stringify([label]),
  ])
  const current = await revision()
  await db.exec(`set request.jwt.claim.sub = '${bob}';`)
  expect(
    (await db.query('select * from public.labels where board_id = $1', [board]))
      .rows,
  ).toEqual([])
  expect(
    (
      await db.query('select * from public.card_labels where board_id = $1', [
        board,
      ])
    ).rows,
  ).toEqual([])
  await expect(
    rpc('create_label', [board, current, 'Stolen', '#244e3c']),
  ).rejects.toThrow(/Board unavailable/)
  await expect(
    rpc('save_label', [board, current, label, 'Stolen', '#244e3c']),
  ).rejects.toThrow(/Board unavailable/)
  await expect(rpc('delete_label', [board, current, label])).rejects.toThrow(
    /Board unavailable/,
  )
  const ownBoard = (await rpc('create_board', ['Bob'])).rows[0]!
    .result as string
  const own = (await rpc('get_board_snapshot', [ownBoard])).rows[0]!.result as {
    board: { version: number }
    columns: { id: string }[]
  }
  await expect(
    rpc('create_card', [
      ownBoard,
      own.board.version,
      own.columns[0]!.id,
      'Forbidden label',
      '',
      null,
      'none',
      JSON.stringify([label]),
    ]),
  ).rejects.toThrow(/Label unavailable/)
  await db.exec('reset role; set role anon;')
  await expect(
    rpc('create_label', [board, current, 'Anonymous', '#244e3c']),
  ).rejects.toThrow(/permission denied/)
  await expect(
    rpc('save_label', [board, current, label, 'Anonymous', '#244e3c']),
  ).rejects.toThrow(/permission denied/)
  await expect(rpc('delete_label', [board, current, label])).rejects.toThrow(
    /permission denied/,
  )
})

it('persists optional deadline times, rejects invalid times and isolates edits by owner', async () => {
  const card = (
    await rpc('create_card', [
      board,
      await revision(),
      columns[0]!.id,
      'Timed task',
      '',
      '2026-10-09',
      'none',
      null,
      '00:05',
    ])
  ).rows[0]!.result as string
  async function deadline() {
    return (
      await db.query(
        'select due_date::text, due_time, column_id, completed_at from public.cards where id = $1',
        [card],
      )
    ).rows[0]
  }
  expect(await deadline()).toMatchObject({
    due_date: '2026-10-09',
    due_time: '00:05',
    column_id: columns[0]!.id,
    completed_at: null,
  })
  const version = await revision()
  await expect(
    rpc('save_card', [
      board,
      version,
      card,
      'Timed task',
      '',
      '2026-10-09',
      false,
      false,
      'none',
      null,
      '24:00',
    ]),
  ).rejects.toThrow(/check constraint/)
  expect(await revision()).toBe(version)
  await db.exec(`set request.jwt.claim.sub = '${bob}'`)
  await expect(
    rpc('save_card', [
      board,
      version,
      card,
      'Intrusion',
      '',
      '2026-10-09',
      false,
      false,
      'none',
      null,
      '12:30',
    ]),
  ).rejects.toThrow(/unavailable/i)
  expect(
    (await db.query('select due_time from public.cards where id = $1', [card]))
      .rows,
  ).toEqual([])
  await db.exec(`set request.jwt.claim.sub = '${alice}'`)
  expect(await deadline()).toMatchObject({ due_time: '00:05' })
  await rpc('save_card', [
    board,
    await revision(),
    card,
    'Timed task',
    '',
    null,
    false,
    false,
  ])
  expect(await deadline()).toMatchObject({
    due_date: null,
    due_time: null,
    completed_at: null,
  })
  await expect(
    rpc('create_card', [
      board,
      await revision(),
      columns[0]!.id,
      'No date',
      '',
      null,
      'none',
      null,
      '12:30',
    ]),
  ).rejects.toThrow(/check constraint/)
})

it('stores a task length, defaults older clients, and protects it across users', async () => {
  const length = async (id: string) =>
    (
      await db.query<{ duration_minutes: number }>(
        'select duration_minutes from public.cards where id = $1',
        [id],
      )
    ).rows[0]?.duration_minutes
  const create = async (minutes: number | null) =>
    (
      await rpc('create_card', [
        board,
        await revision(),
        columns[0]!.id,
        'Sized',
        '',
        null,
        'none',
        null,
        null,
        minutes,
      ])
    ).rows[0]!.result as string
  const save = async (id: string, ...minutes: (number | null)[]) =>
    rpc('save_card', [
      board,
      await revision(),
      id,
      'Sized',
      '',
      null,
      false,
      false,
      'none',
      null,
      null,
      ...minutes,
    ])
  expect(await length(await addCard())).toBe(60)
  const card = await create(90)
  expect(await length(card)).toBe(90)
  await save(card)
  expect(await length(card)).toBe(90)
  await save(card, 30)
  expect(await length(card)).toBe(30)
  for (const invalid of [0, 10, 50, 495])
    await expect(create(invalid)).rejects.toThrow(/check constraint/)
  const version = await revision()
  await db.exec(`set request.jwt.claim.sub = '${bob}'`)
  await expect(
    rpc('save_card', [
      board,
      version,
      card,
      'Intrusion',
      '',
      null,
      false,
      false,
      'none',
      null,
      null,
      120,
    ]),
  ).rejects.toThrow(/unavailable/i)
  await db.exec(`set request.jwt.claim.sub = '${alice}'`)
  expect(await length(card)).toBe(30)
})
