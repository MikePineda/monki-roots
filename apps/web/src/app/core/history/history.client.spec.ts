import { TestBed } from '@angular/core/testing'
import { HistoryClient } from './history.client'

describe('HistoryClient', () => {
  const events = [{ id: 'magna-carta', year: 1215, region: 'british_isles', title: 'Magna Carta' }]
  const answer = (status = 200) => new Response(JSON.stringify(events), { status })

  afterEach(() => vi.restoreAllMocks())

  it('test_a_history_catalog_is_downloaded_once_per_language_and_revalidated', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer())
    const client = TestBed.inject(HistoryClient)

    expect(await client.events('es')).toEqual(events)
    await client.events('es')
    await client.events('en')

    expect(fetch.mock.calls).toEqual([
      ['/content/history/es.json', { cache: 'no-cache' }],
      ['/content/history/en.json', { cache: 'no-cache' }],
    ])
  })

  it('test_a_failed_download_is_tried_again', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(answer(404))
      .mockImplementation(async () => answer())
    const client = TestBed.inject(HistoryClient)

    await expect(client.events('es')).rejects.toThrow('404')
    expect(await client.events('es')).toEqual(events)
  })
})
