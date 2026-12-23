import { TestBed } from '@angular/core/testing'
import { PortraitClient } from './portrait.client'

const entry = { personId: 'dad', version: '0123abcd', width: 400, height: 500 }

describe('PortraitClient', () => {
  const answer = (status: number, body: string | null = null, headers = {}) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status, headers }))
  const read = (etag: string | null = null) =>
    TestBed.inject(PortraitClient).fetch('the family', etag)

  afterEach(() => vi.restoreAllMocks())

  it('test_the_index_arrives_with_its_etag_and_stays_out_of_the_browser_cache', async () => {
    const fetched = answer(200, JSON.stringify({ portraits: [entry] }), { ETag: '"one"' })

    expect(await read()).toEqual({ kind: 'fresh', entries: [entry], etag: '"one"' })
    expect(fetched).toHaveBeenCalledWith(
      '/api/v1/trees/the%20family/portraits',
      expect.objectContaining({ headers: {}, credentials: 'same-origin', cache: 'no-store' })
    )
  })

  it('test_the_known_etag_is_sent_and_304_means_not_modified', async () => {
    const fetched = answer(304)

    expect(await read('"one"')).toEqual({ kind: 'not_modified' })
    expect(fetched.mock.calls[0][1]?.headers).toEqual({ 'If-None-Match': '"one"' })
  })

  it.each([
    [404, 'none'],
    [500, 'none'],
    [503, 'none'],
    [304, 'none'],
  ])('test_status_%i_means_%s_and_is_never_retried', async (status, kind) => {
    const fetched = answer(status)

    expect(await read()).toEqual({ kind })
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('test_an_answer_that_is_no_index_is_not_a_missing_network', async () => {
    for (const body of ['<!doctype html>', '{}', '']) {
      answer(200, body)
      expect(await read(), body).toEqual({ kind: 'none' })
    }
  })

  it('test_no_network_means_offline_also_when_it_is_lost_during_the_answer', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch')
    fetched.mockRejectedValueOnce(new TypeError('fetch failed'))
    expect(await read()).toEqual({ kind: 'offline' })

    const cut = new ReadableStream({ start: (body) => body.error(new TypeError('cut')) })
    fetched.mockResolvedValueOnce(new Response(cut))
    expect(await read()).toEqual({ kind: 'offline' })
  })

  it('test_a_504_of_the_service_worker_is_offline_and_one_of_a_gateway_is_an_answer', async () => {
    // As ngsw-worker.js makes it.
    answer(504, '')
    expect(await read()).toEqual({ kind: 'offline' })
    answer(504, 'Gateway Timeout', { Date: 'Thu, 01 Jan 2026 00:00:00 GMT' })
    expect(await read()).toEqual({ kind: 'none' })
  })
})
