import { TestBed } from '@angular/core/testing'
import type { AssistantRequest } from '@monkiroots/shared'
import { AssistantRequestsClient } from './assistant_requests.client'

const REQUEST: AssistantRequest = {
  ...{ trust: 'known', name: 'Quimbo', host: 'chat.example.com' },
  ...{ expiresAt: '2026-12-24T00:15:00.000Z', trees: [] },
}
const answer = (status: number, body?: unknown, headers?: HeadersInit) => () =>
  Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers })
  )
const unreachable = () => Promise.reject(new TypeError('fetch failed'))

describe('AssistantRequestsClient', () => {
  const client = () => TestBed.inject(AssistantRequestsClient)
  const serve = (response: () => Promise<Response>) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(response)

  afterEach(() => vi.restoreAllMocks())

  it.each([
    ['who asks', answer(200, REQUEST), { kind: 'found', request: REQUEST }],
    ['that it is gone', answer(404, {}), { kind: 'gone' }],
    ['no network', unreachable, { kind: 'offline' }],
    ['the service worker without network', answer(504), { kind: 'offline' }],
    ['a broken server', answer(500, {}), { kind: 'failed' }],
    ['a body that is not JSON', answer(200), { kind: 'failed' }],
  ])('test_reading_a_request_tells_%s', async (_, response, result) => {
    serve(response)

    expect(await client().read('mr_rq_x')).toEqual(result)
  })

  it.each([
    [
      'where to go',
      answer(200, { redirectUrl: 'https://chat.example.com/?code=x' }),
      { kind: 'decided', redirectUrl: 'https://chat.example.com/?code=x' },
    ],
    ['an old request', answer(404, { code: 'E_REQUEST_NOT_FOUND' }), { kind: 'gone' }],
    ['a refusal', answer(404, { code: 'E_TREE_NOT_FOUND' }), { kind: 'refused' }],
    ['a refused shape', answer(422, {}), { kind: 'refused' }],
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
    ['no network', unreachable, { kind: 'offline' }],
    ['a broken server', answer(503, {}), { kind: 'failed' }],
  ])('test_approving_tells_%s', async (_, response, result) => {
    const fetch = serve(response)

    expect(await client().approve('mr/rq', { tree: 'glim', passphrase: 'x' })).toEqual(result)
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/oauth/requests/mr%2Frq/approve',
      expect.objectContaining({ method: 'POST', body: '{"tree":"glim","passphrase":"x"}' })
    )
  })
})
