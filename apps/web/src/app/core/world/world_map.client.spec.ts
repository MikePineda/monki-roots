import { TestBed } from '@angular/core/testing'
import { WorldMapClient } from './world_map.client'

describe('WorldMapClient', () => {
  afterEach(() => vi.restoreAllMocks())

  it('test_the_world_is_downloaded_once_and_again_only_after_a_failure', async () => {
    const world = { width: 10, height: 5, countries: [] }
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockImplementation(async () => new Response(JSON.stringify(world)))
    const client = TestBed.inject(WorldMapClient)

    await expect(client.load()).rejects.toThrow('404')
    expect(await client.load()).toEqual(world)
    await client.load()
    expect(fetch.mock.calls).toEqual([['/geo/world.json'], ['/geo/world.json']])
  })
})
