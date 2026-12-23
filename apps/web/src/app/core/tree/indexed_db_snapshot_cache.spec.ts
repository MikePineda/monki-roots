import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { IndexedDbSnapshotCache, SNAPSHOT_DATABASE } from './indexed_db_snapshot_cache'
import type { CachedSnapshot } from './snapshot_cache'

const entry = (slug: string): CachedSnapshot => ({
  slug,
  etag: '"one"',
  version: 1,
  savedAt: '2026-01-01T00:00:00Z',
  snapshot: fictionalSnapshot(),
})

describe('IndexedDbSnapshotCache', () => {
  beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_each_tree_has_one_record_that_a_new_visit_reads', async () => {
    const cache = new IndexedDbSnapshotCache()
    await cache.save(entry('one'))
    await cache.save({ ...entry('one'), etag: '"two"' })
    await cache.save(entry('other'))
    await cache.delete('other')

    const later = new IndexedDbSnapshotCache()
    expect(await later.read('one')).toEqual({ ...entry('one'), etag: '"two"' })
    expect(await later.read('other')).toBeNull()
  })

  it('test_a_delete_right_after_a_save_wins', async () => {
    const cache = new IndexedDbSnapshotCache()
    await Promise.all([cache.save(entry('one')), cache.delete('one')])

    expect(await cache.read('one')).toBeNull()
  })

  it('test_a_storage_failure_degrades_to_no_cache', async () => {
    const quota = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const cache = new IndexedDbSnapshotCache()
    await cache.save(entry('one'))
    expect(await cache.read('one')).toBeNull()
    quota.mockRestore()

    for (const blocked of [
      undefined,
      {
        open: () => {
          throw new DOMException('private mode', 'SecurityError')
        },
      },
    ]) {
      vi.stubGlobal('indexedDB', blocked)
      const without = new IndexedDbSnapshotCache()
      await without.save(entry('one'))
      expect(await without.read('one')).toBeNull()
      await without.delete('one')
    }
  })

  it('test_a_record_that_cannot_be_deleted_takes_the_database_with_it', async () => {
    const cache = new IndexedDbSnapshotCache()
    await cache.save(entry('one'))
    const broken = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
      throw new DOMException('broken', 'UnknownError')
    })
    await cache.delete('one')
    broken.mockRestore()

    expect((await indexedDB.databases()).map(({ name }) => name)).not.toContain(SNAPSHOT_DATABASE)
    expect(await cache.read('one')).toBeNull()
    await cache.save(entry('one'))
    expect(await cache.read('one')).not.toBeNull()
  })

  it('test_an_update_starts_from_the_record_there_is_and_null_leaves_it', async () => {
    const cache = new IndexedDbSnapshotCache()
    const seen: (string | null | undefined)[] = []
    await cache.update('one', (saved) => {
      seen.push(saved && saved.etag)
      return null
    })
    await cache.save(entry('one'))
    await cache.update('one', (saved) => saved && { ...saved, etag: '"two"' })
    await cache.update('one', () => null)

    expect(seen).toEqual([null])
    expect(await cache.read('one')).toEqual({ ...entry('one'), etag: '"two"' })
  })

  it('test_an_update_that_cannot_be_written_leaves_the_record_and_never_rejects', async () => {
    const cache = new IndexedDbSnapshotCache()
    await cache.save(entry('one'))
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => {
      throw new DOMException('broken', 'UnknownError')
    })
    await cache.update('one', (saved) => saved && { ...saved, etag: '"two"' })
    expect(await cache.read('one')).toEqual(entry('one'))

    vi.stubGlobal('indexedDB', undefined)
    await new IndexedDbSnapshotCache().update('one', (saved) => saved)
  })
})
