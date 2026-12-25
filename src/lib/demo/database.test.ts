// @vitest-environment node
import { expect, it } from 'vitest'
import { demoFetch, startDemo } from './database'

const rpc = async (name: string, args: unknown = {}) => {
  const response = await demoFetch(`https://demo.invalid/rest/v1/rpc/${name}`, {
    method: 'POST',
    body: JSON.stringify(args),
  })
  return { status: response.status, body: await response.json() }
}

it('opens the sample board as its owner and rejects outdated changes', async () => {
  const { boardId, ownerId } = await startDemo()
  const { body } = await rpc('get_board_snapshot', { p_board_id: boardId })
  expect(body.board.owner_id).toBe(ownerId)
  expect(body.cards).toHaveLength(8)
  const change = {
    p_board_id: boardId,
    p_version: body.board.version,
    p_title: 'Later',
  }
  expect((await rpc('create_column', change)).status).toBe(200)
  expect(await rpc('create_column', change)).toMatchObject({
    status: 409,
    body: { code: 'PT409' },
  })
}, 30_000)

it('answers only the database functions the signed-in user may call', async () => {
  expect((await rpc('touch_board')).body.code).toBe('42501')
  for (const args of [{ 'p_title => (select 1)) --': 'x' }, { P_TITLE: 'x' }])
    expect((await rpc('create_board', args)).body.message).toBe(
      'Unsupported demo request',
    )
  const other = await demoFetch('https://demo.invalid/auth/v1/user')
  expect(other.status).toBe(404)
})
