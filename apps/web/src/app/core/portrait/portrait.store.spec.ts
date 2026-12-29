import type { Provider } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { PortraitEntry } from '@monkiroots/shared'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { SNAPSHOT_CACHE } from '../tree/snapshot_cache'
import type { TreeEngine } from '../tree/tree_engine'
import { TreeEngineLoader } from '../tree/tree_engine.loader'
import { TREE_LOCK_CHANNEL, type TreeLockChannel } from '../tree/tree_lock_channel'
import { TreeStore } from '../tree/tree.store'
import { PortraitClient } from './portrait.client'
import { PortraitStore } from './portrait.store'

const entry = (personId: string, version = 'aaaa'): PortraitEntry => ({
  ...{ personId, version },
  ...{ width: 400, height: 500 },
})
const address = (personId: string, version = 'aaaa') =>
  `/api/v1/trees/glim/portraits/${personId}?v=${version}`

const INDEX = 'GET /api/v1/trees/glim/portraits'

describe('PortraitStore', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let otherTab: TreeLockChannel
  /** `If-None-Match` of each request for the index. */
  let known: (string | null)[]
  /** Answers the requests for the index instead of the server. */
  let instead: (() => Promise<Response>) | null
  /** How many requests for the index were answered or failed, and how many the client has read. */
  let answered: number
  let read: number

  /** A page load on the same device. */
  const visit = async (providers: Provider[] = []) => {
    const tabs = new FakeBrowserTabs()
    otherTab = tabs.newTab()
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        ...providers,
      ],
    })
    const trees = TestBed.inject(TreeStore)
    const portraits = TestBed.inject(PortraitStore)
    await trees.open('glim')
    await settle()
    return { trees, portraits, src: (personId: string) => portraits.of(personId)?.src }
  }
  /** Everything that is ready in memory has happened: it takes no longer than one turn. */
  const turn = () => new Promise((resolve) => setTimeout(resolve))
  /** The store has read every index that was answered. One that is held back stays so. */
  const settle = async () => {
    TestBed.tick()
    await turn()
    await vi.waitFor(() => expect(read, 'indexes read').toBe(answered))
    await turn()
  }
  const asked = () => server.requests.filter((request) => request === INDEX).length

  beforeEach(() => {
    localStorage.clear()
    server = new FakeTreeServer()
    server.unlocked = true
    server.portraits = [entry('dad'), entry('grandpa')]
    cache = new MemorySnapshotCache()
    known = []
    instead = null
    answered = 0
    read = 0
    const readIndex = PortraitClient.prototype.fetch
    vi.spyOn(PortraitClient.prototype, 'fetch').mockImplementation(function (
      this: PortraitClient,
      ...asked
    ) {
      return readIndex.apply(this, asked).finally(() => read++)
    })
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (!String(input).endsWith('/portraits')) return server.fetch(input as string, init)
      known.push(new Headers(init?.headers).get('If-None-Match'))
      const answer = instead === null ? server.fetch(input as string, init) : instead()
      return answer.finally(() => answered++)
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_index_is_read_once_after_the_tree_and_answers_for_everybody', async () => {
    const { portraits, src } = await visit()

    expect(portraits.of('dad')).toEqual({ src: address('dad'), width: 400, height: 500 })
    expect(src('grandpa')).toBe(address('grandpa'))
    await settle()
    expect(asked()).toBe(1)
    expect(server.requests.indexOf(INDEX)).toBeGreaterThan(
      server.requests.indexOf('GET /api/v1/trees/glim/snapshot')
    )
  })

  it('test_somebody_outside_the_index_never_has_an_address', async () => {
    const { src } = await visit()

    // `mum` is in the tree, `nobody` is not. Neither is asked about.
    expect([src('mum'), src('nobody'), src('')]).toEqual([undefined, undefined, undefined])
    expect(server.requests.filter((request) => request.includes('/portraits/'))).toEqual([])
  })

  it('test_a_later_visit_shows_the_kept_index_and_revalidates_it_with_its_etag', async () => {
    await visit()
    const etag = cache.entries.get('glim')?.portraits?.etag
    expect(etag).toBeTruthy()
    let answer!: (response: Response) => void
    instead = () => new Promise((resolve) => (answer = resolve))

    const { src } = await visit()
    expect(src('dad')).toBe(address('dad'))
    expect(known).toEqual([null, etag])
    answer(new Response(null, { status: 304 }))
    await settle()
    expect(src('dad')).toBe(address('dad'))
  })

  it('test_looking_for_a_newer_tree_revalidates_the_index_too', async () => {
    const { trees, src } = await visit()
    server.portraits = [entry('dad', 'bbbb'), entry('mum')]
    await trees.refresh()
    await settle()

    expect(asked()).toBe(2)
    expect(known.at(-1)).toBeTruthy()
    expect([src('dad'), src('mum'), src('grandpa')]).toEqual([
      address('dad', 'bbbb'),
      address('mum'),
      undefined,
    ])
    expect(cache.entries.get('glim')?.portraits?.entries).toEqual(server.portraits)
  })

  it('test_offline_the_same_people_have_portraits', async () => {
    await visit()
    server.online = false
    const { trees, src } = await visit()

    expect(trees.fromCache()).toBe(true)
    expect([src('dad'), src('mum')]).toEqual([address('dad'), undefined])
    // The tree could not be checked, so nothing is asked about its portraits.
    expect(asked()).toBe(1)
  })

  it.each([
    ['no network', () => Promise.reject(new TypeError('fetch failed')), true],
    ['the service worker without a network', async () => new Response('', { status: 504 }), true],
    ['a server error', async () => new Response(null, { status: 500 }), false],
    ['another answer', async () => new Response('<!doctype html>'), false],
  ])(
    'test_an_index_that_fails_is_no_error_and_is_tried_on_the_next_load: %s',
    async (_, answer, keeps) => {
      instead = answer
      const { trees, src } = await visit()
      expect([trees.state(), trees.staleReason(), src('dad')]).toEqual(['ready', null, undefined])
      await settle()
      expect(known).toHaveLength(1)
      expect(cache.entries.get('glim')).not.toHaveProperty('portraits')

      instead = null
      expect((await visit()).src('dad')).toBe(address('dad'))
      // Only without an answer does the kept index stand: the server may have withdrawn it.
      server.portraits = [entry('grandpa')]
      instead = answer
      const later = await visit()
      expect(later.src('dad')).toBe(keeps ? address('dad') : undefined)
      expect(cache.entries.get('glim')?.portraits !== undefined).toBe(keeps)

      instead = null
      await later.trees.refresh()
      await settle()
      expect([later.src('dad'), later.src('grandpa')]).toEqual([undefined, address('grandpa')])
    }
  )

  it('test_a_tree_without_portraits_makes_one_request_and_writes_nothing', async () => {
    server.portraits = []
    const saved = vi.spyOn(cache, 'save')
    const written = vi.spyOn(cache.entries, 'set')
    const { src } = await visit()

    expect([asked(), src('dad')]).toEqual([1, undefined])
    // The tree itself.
    expect(saved).toHaveBeenCalledTimes(1)
    expect(written).toHaveBeenCalledTimes(1)
  })

  it('test_an_index_the_server_refuses_takes_the_kept_one_away', async () => {
    await visit()
    instead = async () => new Response(null, { status: 404 })
    const { src } = await visit()

    expect(src('dad')).toBeUndefined()
    expect(cache.entries.get('glim')).toMatchObject({ etag: '"1"' })
    expect(cache.entries.get('glim')).not.toHaveProperty('portraits')
  })

  it.each(['here', 'in another tab'])(
    'test_closing_the_tree_erases_the_index_with_the_snapshot: %s',
    async (where) => {
      const { trees, src } = await visit()
      expect(cache.entries.get('glim')?.portraits?.entries).toHaveLength(2)

      if (where === 'here') await trees.treeLocked('glim')
      else {
        cache.entries.clear()
        otherTab.announce('glim')
      }

      expect(src('dad')).toBeUndefined()
      await settle()
      expect(cache.entries.size).toBe(0)
      expect(asked()).toBe(1)
    }
  )

  it.each(['here', 'in another tab'])(
    'test_an_index_that_arrives_after_closing_is_not_kept: closed %s',
    async (where) => {
      let answer!: (response: Response) => void
      instead = () => new Promise((resolve) => (answer = resolve))
      const { trees, src } = await visit()
      expect(known).toHaveLength(1)
      if (where === 'here') await trees.treeLocked('glim')
      else {
        cache.entries.clear()
        otherTab.announce('glim')
      }
      answer(new Response(JSON.stringify({ portraits: [entry('dad')] })))
      await settle()

      expect([src('dad'), cache.entries.size]).toEqual([undefined, 0])
    }
  )

  it('test_an_index_that_is_being_written_when_the_tree_closes_is_erased', async () => {
    const update = cache.update.bind(cache)
    let write: (() => void) | undefined
    vi.spyOn(cache, 'update').mockImplementation(async (slug, change) => {
      await update(slug, change)
      const isIndex = cache.entries.get(slug)?.portraits !== undefined
      if (isIndex) await new Promise<void>((resolve) => (write = resolve))
    })
    const { trees } = await visit()
    expect(write).toBeDefined()
    const closed = trees.treeLocked('glim')
    write!()
    await closed

    expect(cache.entries.size).toBe(0)
  })

  it('test_another_version_of_the_tree_starts_without_the_old_index', async () => {
    const { trees, src } = await visit()
    server.snapshotVersion = 2
    server.snapshot = fictionalSnapshot(fictionalFamily(), '2026-02-02T00:00:00Z')
    let answer!: (response: Response) => void
    instead = () => new Promise((resolve) => (answer = resolve))
    await trees.refresh()

    expect([trees.version(), src('dad')]).toEqual(['"2"', undefined])
    expect(cache.entries.get('glim')).not.toHaveProperty('portraits')
    await settle()
    expect(known.at(-1)).toBeNull()
    answer(
      new Response(JSON.stringify({ portraits: [entry('mum')] }), { headers: { ETag: '"x"' } })
    )
    await settle()
    expect([src('dad'), src('mum')]).toEqual([undefined, address('mum')])
    expect(cache.entries.get('glim')).toMatchObject({ etag: '"2"', portraits: { etag: '"x"' } })
  })

  it('test_a_new_version_does_not_take_the_kept_index_of_the_copy_it_replaces', async () => {
    await visit()
    const { trees, src } = await visit()
    server.snapshotVersion = 2
    server.snapshot = fictionalSnapshot(fictionalFamily(), '2026-02-02T00:00:00Z')
    instead = () => Promise.reject(new TypeError('fetch failed'))
    await trees.refresh()
    await settle()

    expect([trees.version(), src('dad')]).toEqual(['"2"', undefined])
  })

  it('test_a_late_answer_about_the_version_before_does_not_replace_the_new_index', async () => {
    const answers: ((response: Response) => void)[] = []
    instead = () => new Promise((resolve) => answers.push(resolve))
    const { trees, src } = await visit()
    server.snapshotVersion = 2
    server.snapshot = fictionalSnapshot(fictionalFamily(), '2026-02-02T00:00:00Z')
    await trees.refresh()
    await settle()
    answers[1](new Response(JSON.stringify({ portraits: [entry('mum')] })))
    await settle()
    answers[0](new Response(JSON.stringify({ portraits: [entry('dad')] })))
    await settle()

    expect([src('mum'), src('dad')]).toEqual([address('mum'), undefined])
  })

  it('test_another_tree_with_the_same_version_does_not_take_the_index', async () => {
    // Ready at once: before the store has seen that there was no tree in between.
    // It says who is alive, which a tree asks while it opens, and nothing else.
    const engine: TreeEngine = {
      ask: ({ kind }) =>
        kind === 'living'
          ? Promise.resolve({ ids: [], told: false } as never)
          : new Promise(() => undefined),
      close: () => undefined,
    }
    const load = async () => engine
    const { trees, src } = await visit([{ provide: TreeEngineLoader, useValue: { load } }])
    expect(src('dad')).toBe(address('dad'))
    cache.entries.set('other', {
      ...cache.entries.get('glim')!,
      ...{ slug: 'other', portraits: undefined },
    })
    let shown: unknown[] = []
    vi.mocked(fetch).mockImplementation(async () => {
      shown = [trees.slug(), trees.version(), src('dad')]
      throw new TypeError('fetch failed')
    })
    await trees.open('other')

    expect(shown).toEqual(['other', '"1"', undefined])
  })

  it('test_an_index_of_the_version_before_is_never_kept_with_the_new_tree', async () => {
    const answers: ((response: Response) => void)[] = []
    instead = () => new Promise((resolve) => answers.push(resolve))
    const { trees } = await visit()
    server.snapshotVersion = 2
    server.snapshot = fictionalSnapshot(fictionalFamily(), '2026-02-02T00:00:00Z')
    await trees.refresh()
    // Asked for while version 1 was on screen.
    answers[0](new Response(JSON.stringify({ portraits: [entry('mum')] })))
    await settle()

    expect(cache.entries.get('glim')).toMatchObject({ etag: '"2"' })
    expect(cache.entries.get('glim')).not.toHaveProperty('portraits')
  })

  it('test_a_tree_entered_again_does_not_remember_the_index_from_before_it_was_closed', async () => {
    const { trees, src } = await visit()
    await trees.treeLocked('glim')
    await settle()
    instead = () => Promise.resolve(new Response(null, { status: 503 }))
    await trees.open('glim')
    await settle()

    expect(trees.state()).toBe('ready')
    expect(src('dad')).toBeUndefined()
  })

  it('test_another_tree_has_its_own_portraits', async () => {
    const { trees, src } = await visit()
    server.requests.length = 0
    await trees.open('other')
    await settle()

    expect(src('dad')).toBeUndefined()
    expect(trees.state()).toBe('locked')
    await trees.open('glim')
    expect(src('dad')).toBe(address('dad'))
  })

  it('test_the_cutoff_of_the_tree_and_the_index_do_not_erase_each_other', async () => {
    const { trees } = await visit()
    await trees.useLegendCutoff('glim', 1400)

    expect(cache.entries.get('glim')).toMatchObject({
      legendCutoffYear: 1400,
      portraits: { entries: server.portraits },
    })
  })
})
