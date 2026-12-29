import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import { refusal, route, visitWithServer } from '../../../testing/visitor-requests'
import { REQUEST_LIMIT_MS } from './time_limits'
import { TreeRequests } from './tree_requests'

describe('TreeRequests', () => {
  let server: HttpTestingController
  let requests: TreeRequests

  beforeEach(() => {
    server = visitWithServer()
    requests = TestBed.inject(TreeRequests)
  })

  afterEach(() => server.verify())

  it('test_a_reading_asks_the_route_of_the_tree_with_the_cookie_and_never_from_a_cache', async () => {
    const answer = requests.read<{ visitor: null }>('glim', '/visitor')
    const sent = server.expectOne(route('/visitor'))
    const { request } = sent
    sent.flush({ visitor: null })

    expect([request.method, request.credentials, request.cache]).toEqual([
      'GET',
      'same-origin',
      'no-store',
    ])
    expect(request.headers.keys()).toEqual([])
    expect(await answer).toEqual({ ok: true, value: { visitor: null } })
  })

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
    'test_every_change_says_it_is_json_also_without_a_body: %s',
    async (method) => {
      const body = method === 'DELETE' ? null : { state: 'seen' }
      const answer = requests.write(method, 'glim', '/feedback/7', body)
      const sent = server.expectOne(route('/feedback/7'))
      sent.flush(null, { status: 204, statusText: 'No Content' })

      expect(sent.request.method).toBe(method)
      expect(sent.request.headers.get('Content-Type')).toBe('application/json')
      expect(sent.request.body).toEqual(body)
      expect([sent.request.credentials, sent.request.cache]).toEqual(['same-origin', 'no-store'])
      expect(await answer).toEqual({ ok: true, value: null })
    }
  )

  it('test_the_key_of_the_device_travels_in_its_header_and_a_page_in_the_query', async () => {
    const key = 'k'.repeat(43)
    void requests.read('glim', '/invitations', { deviceKey: key })
    void requests.read('glim', '/visitors', { page: 3 })
    const [links, visitors] = [
      server.expectOne(route('/invitations')),
      server.expectOne(`${route('/visitors')}?page=3`),
    ]
    links.flush({ invitations: [] })
    visitors.flush({})

    expect(links.request.headers.get('X-Device-Key')).toBe(key)
    expect(links.request.urlWithParams).not.toContain(key)
    expect(visitors.request.headers.has('X-Device-Key')).toBe(false)
  })

  it('test_the_slug_is_written_as_a_part_of_the_path', () => {
    void requests.read('los glim/..', '/visitor')

    server.expectOne('/api/v1/trees/los%20glim%2F../visitor').flush({ visitor: null })
  })

  it('test_a_refusal_is_its_named_outcome_and_nothing_else_of_the_answer', async () => {
    const answer = requests.write('POST', 'glim', '/feedback', { text: 'x' })
    server.expectOne(route('/feedback')).flush(...refusal(409, 'E_TREE_FEEDBACK_FULL'))

    expect(await answer).toEqual({ ok: false, refusal: { kind: 'full' } })
    expect(JSON.stringify(await answer)).not.toMatch(/message|feedback|http/i)
  })

  it('test_a_limit_says_how_long_to_wait', async () => {
    const answer = requests.write('PUT', 'glim', '/visitor', {})
    server.expectOne(route('/visitor')).flush(...refusal(429, 'E_TOO_MANY_VISITOR_CHANGES', 37))

    expect(await answer).toEqual({ ok: false, refusal: { kind: 'tooMany', retryAfterSeconds: 37 } })
  })

  it('test_no_answer_and_the_answer_of_the_service_worker_are_offline', async () => {
    const lost = requests.read('glim', '/visitor')
    server.expectOne(route('/visitor')).error(new ProgressEvent('error'))
    const cached = requests.read('glim', '/visitor')
    server
      .expectOne(route('/visitor'))
      .flush('Gateway Timeout', { status: 504, statusText: 'Gateway Timeout' })

    expect(await lost).toEqual({ ok: false, refusal: { kind: 'offline' } })
    expect(await cached).toEqual({ ok: false, refusal: { kind: 'offline' } })
  })

  it.each([
    ['a page of a proxy', '<html>Bad gateway</html>', 502, 'failed'],
    ['a code nobody knows', { code: 'E_SOMETHING_NEW' }, 400, 'rejected'],
    ['a body that is too long', null, 413, 'rejected'],
    ['no body', null, 500, 'failed'],
  ])('test_%s_is_named_by_its_status', async (_, body, status, kind) => {
    const answer = requests.read('glim', '/visitor')
    server.expectOne(route('/visitor')).flush(body, { status, statusText: 'Error' })

    expect(await answer).toEqual({ ok: false, refusal: { kind } })
  })

  it('test_no_request_waits_for_ever', async () => {
    const read = requests.read('glim', '/visitor')
    const written = requests.write('PUT', 'glim', '/visitor', {})
    const [first, second] = server.match(route('/visitor'))

    // The browser ends a request at its limit, and no answer is `offline`.
    expect(REQUEST_LIMIT_MS).toBe(30_000)
    expect([first.request.timeout, second.request.timeout]).toEqual([30_000, 30_000])
    first.error(new ProgressEvent('timeout'))
    second.error(new ProgressEvent('timeout'))
    expect(await Promise.all([read, written])).toEqual([
      { ok: false, refusal: { kind: 'offline' } },
      { ok: false, refusal: { kind: 'offline' } },
    ])
  })
})
