import { TestBed } from '@angular/core/testing'
import { IDBFactory } from 'fake-indexeddb'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { IndexedDbSnapshotCache } from './indexed_db_snapshot_cache'
import { SavedTrees } from './saved_trees'
import { SNAPSHOT_CACHE, type CachedSnapshot } from './snapshot_cache'

const INDEX = {
  etag: '"a"',
  entries: [{ personId: 'dad', version: 'aaaa', width: 400, height: 500 }],
}

describe('SavedTrees', () => {
  let cache: MemorySnapshotCache
  let saved: SavedTrees
  const copy = (etag: string): CachedSnapshot => ({
    ...{ version: 1, slug: 'glim', etag, snapshot: fictionalSnapshot() },
    ...{ savedAt: '2026-01-01T00:00:00Z', legendCutoffYear: 1400 },
  })

  beforeEach(() => {
    cache = new MemorySnapshotCache()
    TestBed.configureTestingModule({ providers: [{ provide: SNAPSHOT_CACHE, useValue: cache }] })
    saved = TestBed.inject(SavedTrees)
  })

  it('test_an_index_is_kept_only_with_the_version_it_was_read_for', async () => {
    // Another tab has saved the next version meanwhile.
    await saved.save(copy('"2"'))
    await saved.savePortraits('glim', '"1"', INDEX)
    expect(cache.entries.get('glim')).toEqual(copy('"2"'))

    await saved.savePortraits('glim', '"2"', INDEX)
    expect(cache.entries.get('glim')).toEqual({ ...copy('"2"'), portraits: INDEX })
  })

  it('test_an_index_without_a_saved_tree_is_not_written', async () => {
    await saved.savePortraits('glim', '"1"', INDEX)
    expect(cache.entries.size).toBe(0)
  })

  it('test_an_index_that_a_lock_overtakes_is_not_written_even_for_a_moment', async () => {
    await saved.save(copy('"1"'))
    const write = vi.spyOn(cache.entries, 'set')
    const late = saved.savePortraits('glim', '"1"', INDEX)
    await Promise.all([saved.locked('glim'), late])

    expect(write).not.toHaveBeenCalled()
    expect(cache.entries.size).toBe(0)
  })

  it.each(['the cutoff first', 'the index first'])(
    'test_two_tabs_that_save_at_once_lose_nothing_of_each_other: %s',
    async (order) => {
      vi.stubGlobal('indexedDB', new IDBFactory())
      try {
        const tab = () => {
          TestBed.resetTestingModule()
          const providers = [{ provide: SNAPSHOT_CACHE, useValue: new IndexedDbSnapshotCache() }]
          TestBed.configureTestingModule({ providers })
          return TestBed.inject(SavedTrees)
        }
        const [one, other] = [tab(), tab()]
        await one.save(copy('"1"'))
        await one.savePortraits('glim', '"1"', INDEX)
        // Both have their database open.
        await other.read('glim')

        // The server has withdrawn the only portrait.
        const withdrawn = { etag: '"b"', entries: [] }
        const saves = [
          () => one.saveLegendCutoff('glim', 1500),
          () => other.savePortraits('glim', '"1"', withdrawn),
        ]
        if (order === 'the index first') saves.reverse()
        await Promise.all(saves.map((save) => save()))

        expect(await one.read('glim')).toEqual({
          ...copy('"1"'),
          legendCutoffYear: 1500,
          portraits: withdrawn,
        })
      } finally {
        vi.unstubAllGlobals()
      }
    }
  )
})
