import { TestBed } from '@angular/core/testing'
import { HealthClient } from './health.client'

describe('HealthClient', () => {
  const answer = (status: number, body: unknown) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

  afterEach(() => vi.restoreAllMocks())

  it('test_health_client_reads_the_version_and_sha_of_the_api', async () => {
    const report = { status: 'ok', version: '1.2.3', sha: 'abc1234' }
    const fetched = answer(200, report)

    expect(await TestBed.inject(HealthClient).read()).toEqual(report)
    expect(fetched.mock.calls[0][0]).toBe('/api/health')
  })

  it('test_health_client_rejects_when_the_server_is_degraded', async () => {
    answer(503, { status: 'degraded' })

    await expect(TestBed.inject(HealthClient).read()).rejects.toThrow('503')
  })

  it('test_health_client_rejects_when_the_server_is_unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))

    await expect(TestBed.inject(HealthClient).read()).rejects.toThrow('fetch failed')
  })
})
