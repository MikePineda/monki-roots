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
    [504, 'failed'],
    [500, 'failed'],
    [304, 'failed'],
  ])('test_status_%i_means_%s_and_is_never_retried', async (status, kind) => {
    const fetched = answer(status)

    expect(await read()).toEqual({ kind })
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('test_no_network_and_an_answer_that_is_no_index_mean_failed', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('fetch failed'))
    expect(await read()).toEqual({ kind: 'failed' })

    for (const body of ['<!doctype html>', '{}']) {
      answer(200, body)
      expect(await read(), body).toEqual({ kind: 'failed' })
    }
  })
})
