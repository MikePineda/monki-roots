import { TestBed } from '@angular/core/testing'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { SnapshotClient } from './snapshot.client'

describe('SnapshotClient', () => {
  const answer = (status: number, body: string | null = null, headers = {}) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status, headers }))
  const read = (etag: string | null = null) =>
    TestBed.inject(SnapshotClient).fetch('the family', etag)

  afterEach(() => vi.restoreAllMocks())

  it('test_a_snapshot_arrives_with_its_etag', async () => {
    const snapshot = fictionalSnapshot()
    const fetched = answer(200, JSON.stringify(snapshot), { ETag: '"one"' })

    expect(await read()).toEqual({ kind: 'fresh', snapshot, etag: '"one"' })
    expect(fetched).toHaveBeenCalledWith(
      '/api/v1/trees/the%20family/snapshot',
      expect.objectContaining({ headers: {}, credentials: 'same-origin', cache: 'no-store' })
    )
  })

  it('test_the_known_etag_is_sent_and_304_means_not_modified', async () => {
    const fetched = answer(304)

    expect(await read('"one"')).toEqual({ kind: 'not_modified' })
    expect(fetched.mock.calls[0][1]?.headers).toEqual({ 'If-None-Match': '"one"' })
  })

  it.each([
    [404, 'locked'],
    [504, 'offline'],
    [500, 'failed'],
    [403, 'failed'],
    // Nobody asked for it, so there is no tree it could refer to.
    [304, 'failed'],
  ])('test_status_%i_means_%s_and_is_never_retried', async (status, kind) => {
    const fetched = answer(status)

    expect(await read()).toEqual({ kind })
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('test_no_network_means_offline_and_a_broken_body_failed', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('fetch failed'))
    expect(await read()).toEqual({ kind: 'offline' })

    answer(200, '<!doctype html>')
    expect(await read()).toEqual({ kind: 'failed' })
  })
})
