import { TestBed } from '@angular/core/testing'
import type { TreeSummary } from '@monkiroots/shared'
import { TreeAccessClient } from './tree_access.client'

const TREE: TreeSummary = {
  slug: 'glim',
  name: 'Familia Glimworth',
  unlocked: true,
  snapshotVersion: 1,
  legendCutoffYear: 1500,
}
const answer = (status: number, body?: unknown, headers?: HeadersInit) => () =>
  Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers })
  )
const unreachable = () => Promise.reject(new TypeError('fetch failed'))

describe('TreeAccessClient', () => {
  const client = () => TestBed.inject(TreeAccessClient)
  const serve = (response: () => Promise<Response>) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(response)

  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['a tree', answer(200, TREE), { kind: 'found', tree: TREE }],
    ['no tree', answer(404, {}), { kind: 'not_found' }],
    ['no network', unreachable, { kind: 'offline' }],
    ['the service worker without network', answer(504), { kind: 'offline' }],
    ['a broken server', answer(500, {}), { kind: 'failed' }],
    ['a body that is not JSON', answer(200), { kind: 'failed' }],
  ])('test_looking_up_a_tree_tells_%s', async (_, response, result) => {
    serve(response)

    expect(await client().lookUp('glim')).toEqual(result)
  })

  it.each([
    ['success', answer(200, TREE), { kind: 'unlocked', tree: TREE }],
    ['a wrong passphrase', answer(401, {}), { kind: 'wrong_passphrase' }],
    ['a refused passphrase', answer(422, {}), { kind: 'wrong_passphrase' }],
    [
      'the wait',
      answer(429, {}, { 'Retry-After': '48' }),
      { kind: 'too_many_attempts', retryAfterSeconds: 48 },
    ],
    [
      'a wait nobody measured',
      answer(429, {}),
      { kind: 'too_many_attempts', retryAfterSeconds: 60 },
    ],
    ['no tree', answer(404, {}), { kind: 'not_found' }],
    ['no network', unreachable, { kind: 'offline' }],
    ['a broken server', answer(503, {}), { kind: 'failed' }],
  ])('test_unlocking_tells_%s', async (_, response, result) => {
    serve(response)

    expect(await client().unlock('glim', 'x')).toEqual(result)
  })

  it('test_the_passphrase_travels_in_the_body_only', async () => {
    const sent = serve(answer(401, {}))
    await client().unlock('gl im', 'río manso')
    const [url, init] = sent.mock.calls[0]

    expect(url).toBe('/api/v1/trees/gl%20im/unlock')
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } })
    expect(JSON.parse(init!.body as string)).toEqual({ passphrase: 'río manso' })
  })

  it.each([
    ['locked', answer(204), { kind: 'locked' }],
    ['offline', unreachable, { kind: 'offline' }],
    ['failed', answer(403, {}), { kind: 'failed' }],
  ])('test_locking_tells_%s', async (_, response, result) => {
    serve(response)

    expect(await client().lock('glim')).toEqual(result)
  })
})
