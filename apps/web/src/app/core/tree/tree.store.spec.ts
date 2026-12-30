import { type Resource } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { TreeData, TreeSnapshot } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { below } from '../../../testing/descendants-of'
import {
  fictionalFamily,
  fictionalSnapshot,
  servedSnapshot,
} from '../../../testing/fictional-family'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { DEVICE_VIEWER_ID } from '../../domain/tree/device_only_person'
import { rememberedDescendant } from '../../domain/tree/remembered_viewer'
import { AppUpdater } from '../app_update/app_updater'
import { DEVICE_KEY_STORAGE, DeviceKey } from '../visitor/device_key'
import { UnsentNotes } from '../visitor/unsent_notes'
import { waitingAnswerKey, WaitingAnswers } from '../visitor/waiting_answers'
import { SNAPSHOT_CACHE } from './snapshot_cache'
import type { TreeEngine } from './tree_engine'
import { TreeEngineLoader } from './tree_engine.loader'
import { TREE_LOCK_CHANNEL, type TreeLockChannel } from './tree_lock_channel'
import { NAMES_OFFERED, TreeStore } from './tree.store'
import { ViewerStorage, viewerStorageKey } from './viewer.storage'

/** The same family after somebody added an ancestor; `without` leaves a person out. */
function newerFamily(without?: string): TreeData {
  const tree = fictionalFamily()
  tree.persons.push({ ...tree.persons[tree.persons.length - 1], id: 'newcomer' })
  tree.persons = tree.persons.filter(({ id }) => id !== without)
  return tree
}

/** Nine generations, where some have both parents, some one and some none, in any part of the file. */
function manyPersons(): TreeData {
  const all = 511
  const at = (row: number) => (row < all ? `p${row}` : undefined)
  const persons = Array.from({ length: all }, (_, row) => {
    const [father, mother] = [at(2 * row + 1), at(2 * row + 2)]
    const born = 2000 - 28 * Math.floor(Math.log2(row + 1))
    return [
      row === 0 ? 'root' : `p${row}`,
      {
        ...{ givenName: `Zorbel ${row}`, surname: 'Quibble', born },
        ...(father !== undefined && row % 5 !== 3 && { father }),
        ...(mother !== undefined && row % 7 !== 4 && row % 5 !== 3 && { mother }),
      },
    ] as const
  })
  return smallTree(Object.fromEntries(persons))
}

describe('TreeStore', () => {
  let cache: MemorySnapshotCache
  let served: () => Response | Promise<Response>
  let requests: Headers[]

  const serve = (snapshot: TreeSnapshot, etag: string) => {
    served = () =>
      requests.at(-1)?.get('If-None-Match') === etag
        ? new Response(null, { status: 304 })
        : new Response(JSON.stringify(snapshot), { status: 200, headers: { ETag: etag } })
  }
  const offline = () => (served = () => Promise.reject(new TypeError('fetch failed')))
  const locked = () => (served = () => new Response(null, { status: 404 }))

  /** A page load on the same device. */
  const visit = (loader?: Pick<TreeEngineLoader, 'load'>) => {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        { provide: SNAPSHOT_CACHE, useValue: cache },
        ...(loader ? [{ provide: TreeEngineLoader, useValue: loader }] : []),
      ],
    })
    return TestBed.inject(TreeStore)
  }
  const visitAndOpen = async (slug = 'family') => {
    const store = visit()
    await store.open(slug)
    return store
  }
  /** Every question the workers of this test were asked, in order. */
  const questions = () =>
    FakeTreeWorker.started.flatMap(({ requests }) =>
      requests.flatMap((request) => (request.type === 'query' ? [request.query] : []))
    )
  const asked = <T>(question: () => Resource<T>) => TestBed.runInInjectionContext(question)
  const value = async <T>(answer: Resource<T | undefined>) => {
    TestBed.tick()
    await vi.waitFor(() => expect(answer.isLoading()).toBe(false))
    return answer.value() as T
  }

  beforeEach(() => {
    localStorage.clear()
    cache = new MemorySnapshotCache()
    requests = []
    FakeTreeWorker.started.length = 0
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
      requests.push(new Headers(init?.headers))
      return served()
    })
    serve(fictionalSnapshot(), '"one"')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_a_fresh_snapshot_is_cached_and_reused_offline', async () => {
    const first = visit()
    expect(first.state()).toBe('idle')
    const opened = first.open('family')
    expect(first.state()).toBe('loading')
    await opened

    expect([first.state(), first.version(), first.fromCache()]).toEqual(['ready', '"one"', false])
    expect(cache.entries.get('family')).toMatchObject({ slug: 'family', etag: '"one"', version: 1 })

    offline()
    const second = await visitAndOpen()
    expect([second.state(), second.version(), second.fromCache()]).toEqual(['ready', '"one"', true])
    expect((await value(asked(() => second.summary()))).personCount).toBe(12)
  })

  it('test_the_cached_tree_shows_before_the_server_answers', async () => {
    await visitAndOpen()
    let answer!: (response: Response) => void
    served = () => new Promise((resolve) => (answer = resolve))
    const store = visit()
    const opened = store.open('family')
    await vi.waitFor(() => expect(store.state()).toBe('ready'))

    expect(store.fromCache()).toBe(true)
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    answer(new Response(null, { status: 304 }))
    await opened
    expect(store.fromCache()).toBe(false)
  })

  it('test_not_modified_keeps_the_cached_tree', async () => {
    await visitAndOpen()
    const saved = cache.entries.get('family')
    const store = await visitAndOpen()

    expect(requests.map((headers) => headers.get('If-None-Match'))).toEqual([null, '"one"'])
    expect([store.state(), store.version(), store.fromCache()]).toEqual(['ready', '"one"', false])
    expect(cache.entries.get('family')).toBe(saved)
    expect(FakeTreeWorker.started).toHaveLength(2)
  })

  it('test_without_network_and_cache_the_state_says_so', async () => {
    offline()
    const store = await visitAndOpen()
    expect(store.state()).toBe('offline_without_cache')

    served = () => new Response(null, { status: 500 })
    await store.refresh()
    expect(store.state()).toBe('failed')

    serve(fictionalSnapshot(), '"one"')
    await store.refresh()
    expect(store.state()).toBe('ready')
    served = () => new Response(null, { status: 500 })
    await store.refresh()
    expect(store.state()).toBe('ready')
  })

  it('test_a_404_wipes_the_cache_the_viewer_and_the_worker_state', async () => {
    const first = await visitAndOpen()
    first.chooseViewer('dad')
    const store = await visitAndOpen()
    expect(store.viewer()).toBe('dad')

    locked()
    await store.refresh()

    expect([store.state(), store.version(), store.viewer()]).toEqual(['locked', null, null])
    expect(cache.entries.size).toBe(0)
    expect(localStorage.getItem(viewerStorageKey('family'))).toBeNull()
    expect(FakeTreeWorker.started.at(-1)?.terminated).toBe(true)

    offline()
    expect((await visitAndOpen()).state()).toBe('offline_without_cache')
  })

  it('test_locking_a_tree_forgets_it_on_this_device', async () => {
    await visitAndOpen('other')
    const store = await visitAndOpen()
    store.chooseViewer('dad')
    const summary = asked(() => store.summary())
    await value(summary)

    await store.treeLocked('family')

    expect([store.state(), store.viewer()]).toEqual(['locked', null])
    expect(summary.value()).toBeUndefined()
    expect([...cache.entries.keys()]).toEqual(['other'])
    expect(localStorage).toHaveLength(0)
    expect(FakeTreeWorker.started.at(-1)?.terminated).toBe(true)

    await store.treeLocked('other')
    expect(cache.entries.size).toBe(0)
  })

  it('test_locking_a_tree_forgets_what_a_visitor_said_and_what_they_did_not_send', async () => {
    const store = await visitAndOpen()
    const notes = TestBed.inject(UnsentNotes)
    for (const slug of ['family', 'other']) {
      TestBed.inject(WaitingAnswers).write(slug, '{"name":"Tavrik Glimworth"}')
      notes.keep(slug, { personId: null, page: null, text: 'Falta mi abuela.' })
    }

    await store.treeLocked('family')

    expect(Object.keys(localStorage)).toEqual([waitingAnswerKey('other')])
    expect([notes.read('family'), notes.read('other')?.text]).toEqual([null, 'Falta mi abuela.'])
  })

  it('test_locking_a_tree_keeps_the_key_of_the_device', async () => {
    const store = await visitAndOpen()
    // Of the whole origin and of no tree: the links this device made are listed by it.
    const key = TestBed.inject(DeviceKey).read()

    await store.treeLocked('family')

    expect(localStorage.getItem(DEVICE_KEY_STORAGE)).toBe(key)
    expect(TestBed.inject(DeviceKey).read()).toBe(key)
    expect(TestBed.inject(DeviceKey).isKept()).toBe(true)
  })

  it('test_a_tree_locked_in_another_tab_forgets_them_here_too', async () => {
    const tabs = new FakeBrowserTabs()
    const otherTab = tabs.newTab()
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('family')
    const notes = TestBed.inject(UnsentNotes)
    // Kept in the memory of this tab: the storage is blocked.
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    const waiting = TestBed.inject(WaitingAnswers)
    waiting.write('family', '{"name":"Tavrik Glimworth"}')
    notes.keep('family', { personId: null, page: null, text: 'Falta mi abuela.' })

    otherTab.announce('family')

    await vi.waitFor(() => expect(store.state()).toBe('locked'))
    expect([waiting.read('family'), notes.read('family')]).toEqual([null, null])
  })

  it('test_locking_during_a_download_keeps_nothing_of_it', async () => {
    let answer!: (response: Response) => void
    served = () => new Promise((resolve) => (answer = resolve))
    const store = visit()
    const opened = store.open('family')
    await vi.waitFor(() => expect(requests).toHaveLength(1))

    await store.treeLocked('family')
    answer(new Response(JSON.stringify(fictionalSnapshot()), { status: 200 }))
    await opened

    expect(store.state()).toBe('locked')
    expect(cache.entries.size).toBe(0)
  })

  it('test_an_unlocked_tree_loads_even_while_an_older_request_is_pending', async () => {
    const answers: ((response: Response) => void)[] = []
    served = () => new Promise((resolve) => answers.push(resolve))
    const store = visit()
    const before = store.open('family')
    expect(store.open('family')).toBe(before)
    await vi.waitFor(() => expect(answers).toHaveLength(1))
    const after = store.treeUnlocked('family')
    await vi.waitFor(() => expect(answers).toHaveLength(2))

    answers[1](new Response(JSON.stringify(fictionalSnapshot()), { status: 200 }))
    await after
    answers[0](new Response(null, { status: 404 }))
    await before

    expect(store.state()).toBe('ready')
    expect(cache.entries.size).toBe(1)
  })

  it('test_a_new_snapshot_version_replaces_the_tree_without_reload', async () => {
    const store = await visitAndOpen()
    const summary = asked(() => store.summary())
    expect((await value(summary)).personCount).toBe(12)

    serve(fictionalSnapshot(newerFamily()), '"two"')
    await store.refresh()

    expect((await value(summary)).personCount).toBe(13)
    expect(store.version()).toBe('"two"')
    expect(cache.entries.get('family')?.etag).toBe('"two"')
    expect(FakeTreeWorker.started.map(({ terminated }) => terminated)).toEqual([true, false])
  })

  it('test_a_saved_tree_of_another_format_is_dropped_and_downloaded_again', async () => {
    await visitAndOpen()
    const saved = cache.entries.get('family')!
    cache.entries.set('family', {
      ...saved,
      version: 99,
      snapshot: { ...saved.snapshot, v: 99 } as unknown as TreeSnapshot,
    })
    const store = await visitAndOpen()

    expect(requests.at(-1)?.has('If-None-Match')).toBe(false)
    expect(store.state()).toBe('ready')
    expect(cache.entries.get('family')?.version).toBe(1)
  })

  it.each([
    ['another version', 3, 'app_too_old', 1],
    ['a damaged one', 2, 'failed', 0],
  ] as const)(
    'test_a_newer_snapshot_format_asks_for_an_app_update: %s',
    async (_, v, state, updates) => {
      serve({ ...fictionalSnapshot(), v } as unknown as TreeSnapshot, '"three"')
      const store = visit()
      const update = vi.spyOn(TestBed.inject(AppUpdater), 'update').mockResolvedValue()
      await store.open('family')

      expect(store.state()).toBe(state)
      expect(store.appIsTooOld()).toBe(updates === 1)
      expect(update).toHaveBeenCalledTimes(updates)
      expect(cache.entries.size).toBe(0)
    }
  )

  it('test_the_cached_tree_stays_while_the_app_updates', async () => {
    await visitAndOpen()
    serve({ ...fictionalSnapshot(), v: 3 } as unknown as TreeSnapshot, '"three"')
    const store = visit()
    const update = vi.spyOn(TestBed.inject(AppUpdater), 'update').mockResolvedValue()
    await store.open('family')

    expect([store.state(), store.version(), store.appIsTooOld()]).toEqual(['ready', '"one"', true])
    expect(store.staleReason()).toBeNull()
    expect(update).toHaveBeenCalledTimes(1)
    expect(cache.entries.get('family')?.etag).toBe('"one"')

    serve(fictionalSnapshot(newerFamily()), '"two"')
    await store.refresh()
    expect([store.version(), store.appIsTooOld()]).toEqual(['"two"', false])
  })

  it('test_opening_another_tree_leaves_the_first_one', async () => {
    const store = await visitAndOpen()
    await store.open('other')

    expect([store.slug(), store.state()]).toEqual(['other', 'ready'])
    expect(FakeTreeWorker.started.map(({ terminated }) => terminated)).toEqual([true, false])
    expect([...cache.entries.keys()]).toEqual(['family', 'other'])
  })

  it('test_the_viewer_defaults_to_the_root_person', async () => {
    const store = visit()
    expect(store.viewer()).toBeNull()
    await store.open('family')

    expect(store.viewer()).toBe('root')
    expect(store.chooseViewer('nobody')).toBe(false)
    expect(store.viewer()).toBe('root')
    expect(localStorage).toHaveLength(0)
  })

  it('test_the_viewer_is_remembered_per_tree', async () => {
    const first = await visitAndOpen()
    expect(first.chooseViewer('dad')).toBe(true)
    await first.open('other')
    expect(first.viewer()).toBe('root')
    first.chooseViewer('mum')

    expect((await visitAndOpen()).viewer()).toBe('dad')
    expect((await visitAndOpen('other')).viewer()).toBe('mum')
  })

  it('test_a_viewer_missing_from_the_new_snapshot_falls_back_to_the_root', async () => {
    const store = await visitAndOpen()
    store.chooseViewer('brother')
    serve(fictionalSnapshot(newerFamily('brother')), '"two"')
    await store.refresh()

    expect(store.viewer()).toBe('root')
    expect((await value(asked(() => store.summary()))).viewer.id).toBe('root')
  })

  it('test_a_viewer_the_server_no_longer_has_is_forgotten_and_the_device_is_asked_again', async () => {
    const store = await visitAndOpen()
    const question = store.viewerQuestion(() => null)
    store.chooseViewer('brother')
    expect([store.hasChosenViewer(), question()]).toEqual([true, { kind: 'none' }])

    serve(fictionalSnapshot(newerFamily('brother')), '"two"')
    await store.refresh()

    expect([store.hasChosenViewer(), question()]).toEqual([false, { kind: 'who' }])
    expect(localStorage.getItem(viewerStorageKey('family'))).toBeNull()
    // The next visit is asked too, and "not now" is an answer that no tree takes away.
    const later = await visitAndOpen()
    expect(later.hasChosenViewer()).toBe(false)
    later.chooseNobody()
    serve(fictionalSnapshot(newerFamily('dad')), '"three"')
    await later.refresh()
    expect([later.hasChosenViewer(), localStorage.getItem(viewerStorageKey('family'))]).toEqual([
      true,
      '',
    ])
  })

  it('test_a_viewer_missing_from_a_saved_copy_is_kept_until_the_server_says', async () => {
    serve(fictionalSnapshot(newerFamily('brother')), '"old"')
    await visitAndOpen()
    localStorage.setItem(viewerStorageKey('family'), 'brother')
    offline()

    const store = await visitAndOpen()
    // Asked while the copy has nobody to see the tree as, and nothing is thrown away yet.
    expect([store.fromCache(), store.hasChosenViewer(), store.viewer()]).toEqual([
      true,
      false,
      'root',
    ])
    expect(localStorage.getItem(viewerStorageKey('family'))).toBe('brother')

    serve(fictionalSnapshot(), '"new"')
    await store.refresh()
    expect([store.fromCache(), store.hasChosenViewer(), store.viewer()]).toEqual([
      false,
      true,
      'brother',
    ])
  })

  it('test_only_the_living_whom_the_tree_has_are_asked_about', async () => {
    const store = await visitAndOpen()
    const about = (personId: string) => store.viewerQuestion(() => ({ kind: 'self', personId }))()

    // The root is the one living person of this family.
    expect(about('root')).toEqual({ kind: 'invited', personId: 'root' })
    expect(about('dad')).toEqual({ kind: 'who' })
    expect(about('nobody')).toEqual({ kind: 'who' })
  })

  it('test_who_is_living_is_what_the_core_read_and_not_a_second_reading_of_the_snapshot', async () => {
    const snapshot = fictionalSnapshot()
    const dad = snapshot.persons.id.indexOf('dad')
    // A damaged value: the core hides such a person as one of the living, and so does the page.
    ;(snapshot.persons.living as number[])[dad] = 2
    serve(snapshot, '"damaged"')
    const store = await visitAndOpen()
    const about = (personId: string) => store.viewerQuestion(() => ({ kind: 'self', personId }))()

    expect((await value(asked(() => store.person(() => 'dad')))).living).toBe(true)
    expect(about('dad')).toEqual({ kind: 'invited', personId: 'dad' })
    expect(about('grandpa')).toEqual({ kind: 'who' })
    expect(questions().filter(({ kind }) => kind === 'living')).toHaveLength(1)
  })

  describe('a tree that serves an id only a device may have', () => {
    const odd = (): TreeData => {
      const tree = fictionalFamily()
      const stray = { ...tree.persons.find(({ id }) => id === 'brother')!, id: DEVICE_VIEWER_ID }
      return { ...tree, persons: [...tree.persons, stray] }
    }

    it('test_it_is_drawn_from_nobody_outside_and_says_so_to_whoever_asks', async () => {
      serve(fictionalSnapshot(odd()), '"odd"')
      const store = await visitAndOpen()

      expect(store.takesOutsiders()).toBe(false)
      expect(store.chooseDescendantOf(below('dad', 1))).toBe(false)
      expect([store.viewer(), store.descendantViewer()]).toEqual(['root', null])
      expect(localStorage).toHaveLength(0)
    })

    it('test_an_invitation_for_a_descendant_asks_who_looks_and_not_whether_they_descend', async () => {
      serve(fictionalSnapshot(odd()), '"odd"')
      const store = await visitAndOpen()
      const invitation = { kind: 'descendant', steps: 1, ...below('dad', 1) } as const

      expect(store.viewerQuestion(() => invitation)()).toEqual({ kind: 'who' })
    })

    it('test_a_device_that_said_whose_descendant_it_is_is_asked_again', async () => {
      localStorage.setItem(viewerStorageKey('family'), rememberedDescendant(below('dad', 1)))
      serve(fictionalSnapshot(odd()), '"odd"')
      const store = await visitAndOpen()

      expect([store.viewer(), store.hasChosenViewer()]).toEqual(['root', false])
      expect(store.viewerQuestion(() => null)()).toEqual({ kind: 'who' })
    })

    it('test_every_other_tree_takes_somebody_from_outside', async () => {
      expect((await visitAndOpen()).takesOutsiders()).toBe(true)
    })
  })

  describe('a viewer the tree does not have', () => {
    const grandchild = below('grandpa', 2)

    it('test_a_descendant_of_somebody_in_the_tree_sees_it_from_a_person_of_this_device', async () => {
      const store = await visitAndOpen()
      const sheet = asked(() => store.person(() => 'root'))
      expect((await value(sheet)).kinship.label.es).toBe('tú')

      expect(store.chooseDescendantOf(grandchild)).toBe(true)

      expect([store.viewer(), store.descendantViewer()]).toEqual([DEVICE_VIEWER_ID, grandchild])
      expect([store.isSeenAsSomeoneElse(), store.hasChosenViewer()]).toEqual([true, true])
      expect((await value(sheet)).kinship.label.es).toBe('prima hermana')
      expect(questions().at(-1)).toMatchObject({
        ...{ kind: 'person', viewerId: DEVICE_VIEWER_ID, viewerDescends: grandchild },
      })
    })

    it('test_nobody_descends_from_a_person_the_tree_does_not_have', async () => {
      const store = await visitAndOpen()

      expect(store.chooseDescendantOf(below('nobody', 1))).toBe(false)
      expect(store.chooseDescendantOf(below(DEVICE_VIEWER_ID, 1))).toBe(false)
      expect(store.chooseViewer(DEVICE_VIEWER_ID)).toBe(false)
      expect([store.viewer(), store.descendantViewer()]).toEqual(['root', null])
      expect(localStorage).toHaveLength(0)
    })

    it('test_a_device_only_viewer_is_kept_next_to_the_viewer_and_nowhere_else', async () => {
      const store = await visitAndOpen()
      const saved = structuredClone(cache.entries.get('family'))
      const sent = requests.length
      store.chooseDescendantOf(grandchild)
      await value(TestBed.runInInjectionContext(() => store.summary()))

      expect(Object.keys(localStorage)).toEqual([viewerStorageKey('family')])
      expect(cache.entries.get('family')).toEqual(saved)
      expect(JSON.stringify(saved)).not.toContain('device:')
      // Nothing was asked of the server, and what was loaded into the worker is the tree as served.
      expect(requests).toHaveLength(sent)
      expect(FakeTreeWorker.started).toHaveLength(1)
      expect(JSON.stringify(FakeTreeWorker.started[0].requests[0])).not.toContain('device:')
    })

    it('test_a_device_only_viewer_is_kept_across_reloads_and_new_versions', async () => {
      const first = await visitAndOpen()
      first.chooseDescendantOf(grandchild)

      const again = await visitAndOpen()
      expect([again.viewer(), again.descendantViewer()]).toEqual([DEVICE_VIEWER_ID, grandchild])

      serve(fictionalSnapshot(newerFamily('brother')), '"two"')
      await again.refresh()
      expect([again.version(), again.viewer()]).toEqual(['"two"', DEVICE_VIEWER_ID])
      expect((await value(asked(() => again.summary()))).viewer.id).toBe(DEVICE_VIEWER_ID)
    })

    it('test_a_new_version_without_the_chosen_person_asks_again', async () => {
      const store = await visitAndOpen()
      store.chooseDescendantOf(grandchild)
      const question = store.viewerQuestion(() => null)
      expect(question()).toEqual({ kind: 'none' })

      serve(fictionalSnapshot(newerFamily('grandpa')), '"two"')
      await store.refresh()

      expect(question()).toEqual({ kind: 'who' })
      // Until somebody answers, the tree is seen as its root, and the old answer is not kept.
      expect([store.viewer(), store.descendantViewer()]).toEqual(['root', null])
      expect(localStorage.getItem(viewerStorageKey('family'))).toBeNull()
      expect((await value(asked(() => store.summary()))).viewer.id).toBe('root')
    })

    it('test_a_device_only_viewer_is_forgotten_when_the_tree_is_locked', async () => {
      const store = await visitAndOpen()
      store.chooseDescendantOf(grandchild)
      expect(localStorage.getItem(viewerStorageKey('family'))).not.toBeNull()

      locked()
      await store.refresh()

      expect([store.state(), store.viewer(), store.descendantViewer()]).toEqual([
        ...['locked', null, null],
      ])
      expect(localStorage).toHaveLength(0)
      serve(fictionalSnapshot(), '"one"')
      const next = await visitAndOpen()
      expect([next.viewer(), next.hasChosenViewer()]).toEqual(['root', false])
      expect(next.viewerQuestion(() => null)()).toEqual({ kind: 'who' })
    })

    it('test_a_tree_closed_by_hand_forgets_a_device_only_viewer_too', async () => {
      const store = await visitAndOpen()
      store.chooseDescendantOf(grandchild)

      await store.treeLocked('family')

      expect(localStorage).toHaveLength(0)
      expect(store.descendantViewer()).toBeNull()
    })

    it('test_the_tree_being_confirmed_asks_nothing_again_of_a_device_only_viewer', async () => {
      const store = await visitAndOpen()
      store.chooseDescendantOf(grandchild)
      await value(asked(() => store.summary()))
      const before = questions().length

      await store.refresh()
      TestBed.tick()

      expect(store.check()).toBe(2)
      expect(questions()).toHaveLength(before)
    })

    it('test_a_tab_that_still_asks_takes_a_device_only_viewer_answered_in_another', async () => {
      const store = await visitAndOpen()
      const question = store.viewerQuestion(() => null)
      const answeredElsewhere = (newValue: string) =>
        window.dispatchEvent(
          new StorageEvent('storage', {
            ...{ storageArea: localStorage, key: viewerStorageKey('family'), newValue },
          })
        )
      expect(question()).toEqual({ kind: 'who' })

      answeredElsewhere(rememberedDescendant(grandchild))
      expect([question(), store.viewer(), store.descendantViewer()]).toEqual([
        { kind: 'none' },
        DEVICE_VIEWER_ID,
        grandchild,
      ])

      // A tab that has its own answer keeps it.
      answeredElsewhere('dad')
      expect(store.descendantViewer()).toEqual(grandchild)
    })

    it('test_blocked_local_storage_keeps_a_device_only_viewer_for_this_visit', async () => {
      for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
        vi.spyOn(Storage.prototype, method).mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError')
        })
      }
      const store = await visitAndOpen()

      expect(store.chooseDescendantOf(grandchild)).toBe(true)
      expect([store.viewer(), store.hasChosenViewer()]).toEqual([DEVICE_VIEWER_ID, true])
      // Another screen of the same visit reads the same answer.
      expect(TestBed.inject(ViewerStorage).read('family')).toBe(rememberedDescendant(grandchild))
    })

    it('test_an_invitation_for_a_descendant_is_asked_about_and_changes_nothing', async () => {
      const store = await visitAndOpen()
      const invitation = { kind: 'descendant', steps: 2, ...grandchild } as const
      const question = store.viewerQuestion(() => invitation)

      expect(question()).toEqual({ kind: 'invitedDescendant', of: invitation })
      expect([store.viewer(), store.hasChosenViewer()]).toEqual(['root', false])
      store.chooseDescendantOf(grandchild)
      expect(question()).toEqual({ kind: 'none' })
    })
  })

  describe('beside a person, without being them', () => {
    it('test_the_tree_is_drawn_from_that_person_also_after_a_reload', async () => {
      const store = await visitAndOpen()

      store.chooseBeside('dad')

      const said = (one: typeof store) => [one.viewer(), one.whoLooks(), one.hasChosenViewer()]
      expect(said(store)).toEqual(['dad', 'watching', true])
      expect([store.you(), store.speaksOfTheTree()]).toEqual([null, true])
      expect((await value(asked(() => store.summary()))).viewer.id).toBe('dad')
      expect(said(await visitAndOpen())).toEqual(['dad', 'watching', true])
    })

    it.each([
      ['as the server sends it', servedSnapshot],
      ['of the first format', fictionalSnapshot],
    ])('test_everybody_with_parents_is_drawn_from_in_a_snapshot_%s', async (_, encoded) => {
      const tree = manyPersons()
      const children = new Set(tree.parentLinks.map(({ childId }) => childId))
      serve(encoded(tree), '"one"')
      const store = await visitAndOpen()
      const wrong = tree.persons.filter(({ id }) => {
        store.chooseBeside(id)
        return store.viewer() !== (children.has(id) ? id : 'root')
      })

      expect(children.size).toBeGreaterThan(150)
      expect(children.size).toBeLessThan(tree.persons.length)
      expect(wrong.map(({ id }) => id)).toEqual([])
    })

    it('test_a_person_without_parents_in_the_tree_leaves_it_drawn_from_the_root', async () => {
      const store = await visitAndOpen()

      store.chooseBeside('grandma')

      expect([store.viewer(), store.whoLooks()]).toEqual(['root', 'watching'])
    })

    it('test_a_later_import_without_that_person_draws_from_the_root_and_asks_nothing', async () => {
      const store = await visitAndOpen()
      const question = store.viewerQuestion(() => null)
      store.chooseBeside('brother')
      expect(store.viewer()).toBe('brother')
      serve(fictionalSnapshot(newerFamily('brother')), '"two"')
      await store.refresh()

      expect([store.viewer(), question()]).toEqual(['root', { kind: 'none' }])
    })

    it('test_a_look_from_there_comes_back_there', async () => {
      const store = await visitAndOpen()
      store.chooseBeside('dad')
      store.lookAs('grandpa')
      expect([store.whoLooks(), store.speaksOfTheTree()]).toEqual(['looking', false])

      store.lookAsYourself()

      expect([store.viewer(), store.whoLooks()]).toEqual(['dad', 'watching'])
    })

    it('test_another_answer_takes_its_place', async () => {
      const store = await visitAndOpen()
      store.chooseBeside('dad')
      store.chooseViewer('grandpa')

      expect([store.you(), store.whoLooks()]).toEqual(['grandpa', 'you'])
      expect(store.speaksOfTheTree()).toBe(false)
    })
  })

  describe('looking as somebody else for a while', () => {
    it('test_a_look_draws_the_tree_from_that_person_and_the_way_back_is_who_the_device_said', async () => {
      const store = await visitAndOpen()
      store.chooseViewer('dad')
      expect([store.whoLooks(), store.viewer()]).toEqual(['you', 'dad'])

      expect(store.lookAs('grandpa')).toBe(true)

      expect([store.whoLooks(), store.viewer(), store.hasChosenViewer()]).toEqual([
        'looking',
        'grandpa',
        true,
      ])
      expect((await value(asked(() => store.summary()))).viewer.id).toBe('grandpa')
      // A reload, another tab later: the look is still there, and so is the way back.
      const later = await visitAndOpen()
      expect([later.whoLooks(), later.viewer()]).toEqual(['looking', 'grandpa'])

      later.lookAsYourself()

      expect([later.whoLooks(), later.viewer()]).toEqual(['you', 'dad'])
      expect(localStorage.getItem(viewerStorageKey('family'))).toBe('dad')
    })

    it('test_whoever_only_looks_comes_back_to_only_looking', async () => {
      const store = await visitAndOpen()
      store.chooseNobody()
      expect(store.whoLooks()).toBe('watching')

      store.lookAs('dad')
      expect([store.whoLooks(), store.viewer()]).toEqual(['looking', 'dad'])
      store.lookAsYourself()

      expect([store.whoLooks(), store.viewer()]).toEqual(['watching', 'root'])
      expect(localStorage.getItem(viewerStorageKey('family'))).toBe('')
    })

    it('test_somebody_the_tree_does_not_have_comes_back_to_their_own_place', async () => {
      const store = await visitAndOpen()
      store.chooseDescendantOf(below('dad', 2))
      expect(store.whoLooks()).toBe('outside')

      store.lookAs('grandpa')
      expect([store.whoLooks(), store.descendantViewer()]).toEqual(['looking', null])
      store.lookAsYourself()

      expect([store.whoLooks(), store.viewer()]).toEqual(['outside', DEVICE_VIEWER_ID])
      expect(store.descendantViewer()).toEqual(below('dad', 2))
    })

    it('test_looking_as_yourself_is_no_look', async () => {
      const store = await visitAndOpen()
      store.chooseViewer('dad')

      expect(store.lookAs('dad')).toBe(true)

      expect([store.whoLooks(), store.viewer()]).toEqual(['you', 'dad'])
      expect(localStorage.getItem(viewerStorageKey('family'))).toBe('dad')
    })

    it('test_nobody_looks_as_somebody_the_tree_does_not_have', async () => {
      const store = await visitAndOpen()
      store.chooseViewer('dad')

      expect(store.lookAs('nobody')).toBe(false)
      expect(store.lookAs(DEVICE_VIEWER_ID)).toBe(false)

      expect([store.whoLooks(), store.viewer()]).toEqual(['you', 'dad'])
    })

    it('test_saying_who_you_are_ends_a_look', async () => {
      const store = await visitAndOpen()
      store.chooseNobody()
      store.lookAs('grandpa')

      store.chooseViewer('dad')

      expect([store.whoLooks(), store.viewer()]).toEqual(['you', 'dad'])
    })

    it('test_a_device_that_was_never_asked_is_still_asked_while_it_looks_as_somebody', async () => {
      const store = await visitAndOpen()
      const question = store.viewerQuestion(() => null)

      store.lookAs('grandpa')

      expect([store.viewer(), store.hasChosenViewer(), question()]).toEqual([
        'grandpa',
        false,
        { kind: 'who' },
      ])
    })

    it('test_a_look_as_somebody_the_new_version_lacks_is_over_and_the_answer_stays', async () => {
      const store = await visitAndOpen()
      store.chooseViewer('dad')
      store.lookAs('brother')
      serve(fictionalSnapshot(newerFamily('brother')), '"two"')
      await store.refresh()

      expect([store.whoLooks(), store.viewer(), store.hasChosenViewer()]).toEqual([
        'you',
        'dad',
        true,
      ])
      expect(localStorage.getItem(viewerStorageKey('family'))).toBe('dad')
    })
  })

  it('test_changing_the_viewer_recomputes_kinship_and_longest_lines', async () => {
    const store = await visitAndOpen()
    const sheet = asked(() => store.person(() => 'grandpa'))
    const lines = asked(() => store.longestLines(() => ({ ranking: 'total', limit: 1 })))
    expect((await value(sheet)).kinship.label.en).toBe('grandfather')
    expect((await value(lines)).overall[0].generations).toBe(5)

    store.chooseViewer('dad')

    expect((await value(sheet)).kinship.label.en).toBe('father')
    expect((await value(lines)).overall[0].generations).toBe(4)
  })

  it('test_restarting_brings_a_new_worker_and_keeps_the_viewer', async () => {
    const store = await visitAndOpen()
    store.chooseViewer('dad')
    await store.restart()

    expect(FakeTreeWorker.started.map(({ terminated }) => terminated)).toEqual([true, false])
    expect((await value(asked(() => store.summary()))).viewer.id).toBe('dad')
  })

  it('test_a_saved_tree_says_why_it_could_not_be_checked', async () => {
    expect((await visitAndOpen()).staleReason()).toBeNull()
    offline()
    const store = await visitAndOpen()
    expect(store.staleReason()).toBe('offline')

    served = () => new Response(null, { status: 500 })
    await store.refresh()
    expect(store.staleReason()).toBe('failed')

    serve(fictionalSnapshot(), '"one"')
    await store.refresh()
    expect(store.staleReason()).toBeNull()
  })

  it('test_the_legend_cutoff_of_the_tree_is_used_and_saved_with_it', async () => {
    const legendary = async (store: TreeStore) =>
      (await value(asked(() => store.summary()))).stats.byReliability.legendary
    const first = await visitAndOpen()
    expect(await legendary(first)).toBe(1)

    await first.useLegendCutoff('family', 1900)
    expect(await legendary(first)).toBe(3)

    offline()
    expect(await legendary(await visitAndOpen())).toBe(3)
    serve(fictionalSnapshot(newerFamily()), '"two"')
    await visitAndOpen()
    expect(cache.entries.get('family')).toMatchObject({ etag: '"two"', legendCutoffYear: 1900 })
  })

  it('test_a_cutoff_that_arrives_after_a_lock_saves_nothing', async () => {
    const store = await visitAndOpen()
    const saving = store.useLegendCutoff('family', 1900)
    await store.treeLocked('family')
    await saving

    expect(cache.entries.size).toBe(0)
    expect(store.legendCutoffYear()).toBeUndefined()
  })

  describe('with another tab', () => {
    let otherTab: TreeLockChannel
    let tabs: FakeBrowserTabs

    const visitBeside = () => {
      tabs = new FakeBrowserTabs()
      otherTab = tabs.newTab()
      TestBed.resetTestingModule()
      TestBed.configureTestingModule({
        providers: [
          { provide: SNAPSHOT_CACHE, useValue: cache },
          { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        ],
      })
      return TestBed.inject(TreeStore)
    }

    it('test_closing_a_tree_closes_it_in_every_tab', async () => {
      const store = visitBeside()
      await store.open('family')
      const summary = asked(() => store.summary())
      await value(summary)
      // The tab that closes it wipes the device first or meanwhile.
      cache.entries.clear()
      const deleted = vi.spyOn(cache, 'delete')

      otherTab.announce('family')

      expect([store.state(), store.version(), store.viewer()]).toEqual(['locked', null, null])
      expect(summary.value()).toBeUndefined()
      expect(FakeTreeWorker.started.at(-1)?.terminated).toBe(true)
      await new Promise((resolve) => setTimeout(resolve))
      expect(deleted).not.toHaveBeenCalled()
      expect(tabs.announced).toEqual(['family'])
    })

    it('test_closing_a_tree_leaves_the_others_open', async () => {
      const store = visitBeside()
      await store.open('family')
      otherTab.announce('other')

      expect(store.state()).toBe('ready')
      expect([...cache.entries.keys()]).toEqual(['family'])
    })

    it('test_only_a_tree_that_was_open_here_is_closed_elsewhere', async () => {
      const store = visitBeside()
      locked()
      await store.open('family')
      expect([store.state(), tabs.announced]).toEqual(['locked', []])

      serve(fictionalSnapshot(), '"one"')
      await store.treeUnlocked('family')
      locked()
      await store.refresh()
      expect(tabs.announced).toEqual(['family'])
      await store.treeLocked('family')
      expect(tabs.announced).toEqual(['family', 'family'])
    })

    it.each(['here', 'in another tab'])(
      'test_a_snapshot_that_arrives_after_closing_is_not_stored: closed %s',
      async (where) => {
        const store = visitBeside()
        const close = () =>
          where === 'here' ? void store.treeLocked('family') : otherTab.announce('family')

        // Closed during the download.
        let answer!: (response: Response) => void
        served = () => new Promise((resolve) => (answer = resolve))
        const opened = store.open('family')
        await vi.waitFor(() => expect(requests).toHaveLength(1))
        close()
        answer(new Response(JSON.stringify(fictionalSnapshot()), { status: 200 }))
        await opened
        expect([store.state(), cache.entries.size]).toEqual(['locked', 0])

        // Closed while the copy is being written.
        serve(fictionalSnapshot(), '"one"')
        const save = cache.save.bind(cache)
        let write!: () => void
        const saving = vi.spyOn(cache, 'save').mockImplementation(async (entry) => {
          await new Promise<void>((resolve) => (write = resolve))
          await save(entry)
        })
        const again = store.treeUnlocked('family')
        await vi.waitFor(() => expect(saving).toHaveBeenCalled())
        close()
        write()
        await again
        await vi.waitFor(() => expect(cache.entries.size).toBe(0))
        expect(store.state()).toBe('locked')
      }
    )
  })

  describe('after the back button restores the page', () => {
    /** Restored while the server thinks: what is on screen meanwhile, and the answer. */
    const restore = async (store: TreeStore) => {
      let answer!: (response: Response) => void
      const before = requests.length
      served = () => new Promise((resolve) => (answer = resolve))
      const checked = store.recheck()
      expect([store.state(), store.version()]).toEqual(['loading', null])
      await vi.waitFor(() => expect(requests).toHaveLength(before + 1))
      expect([store.state(), store.version()]).toEqual(['loading', null])
      return async (response: Response) => {
        answer(response)
        await checked
      }
    }

    it('test_a_page_restored_from_the_back_cache_checks_again', async () => {
      const store = await visitAndOpen()
      store.chooseViewer('dad')
      const answer = await restore(store)
      expect(requests.at(-1)?.get('If-None-Match')).toBe('"one"')
      await answer(new Response(null, { status: 304 }))
      expect([store.state(), store.viewer(), store.fromCache()]).toEqual(['ready', 'dad', false])

      await (
        await restore(store)
      )(new Response(null, { status: 404 }))
      expect([store.state(), store.version(), cache.entries.size]).toEqual(['locked', null, 0])
    })

    it('test_a_restored_page_without_network_shows_the_copy_it_still_has', async () => {
      const store = await visitAndOpen()
      await (
        await restore(store)
      )(new Response(null, { status: 504 }))
      expect([store.state(), store.staleReason()]).toEqual(['ready', 'offline'])

      cache.entries.clear()
      await (
        await restore(store)
      )(new Response(null, { status: 504 }))
      expect(store.state()).toBe('offline_without_cache')
    })

    it('test_a_restored_page_without_a_usable_copy_downloads_the_tree', async () => {
      const store = await visitAndOpen()
      const saved = cache.entries.get('family')!
      const damaged = { ...saved.snapshot, v: 99 } as unknown as TreeSnapshot
      cache.entries.set('family', { ...saved, version: 99, snapshot: damaged })
      serve(fictionalSnapshot(), '"one"')
      await store.recheck()

      expect(requests.slice(-2).map((sent) => sent.get('If-None-Match'))).toEqual(['"one"', null])
      expect([store.state(), cache.entries.get('family')?.version]).toEqual(['ready', 1])
    })
  })

  it('test_saving_the_cutoff_never_brings_an_older_snapshot_back', async () => {
    const store = await visitAndOpen()
    const update = cache.update.bind(cache)
    let answer!: () => void
    vi.spyOn(cache, 'update').mockImplementationOnce(async (slug, change) => {
      await new Promise<void>((resolve) => (answer = resolve))
      await update(slug, change)
    })
    const cutoff = store.useLegendCutoff('family', 1900)
    await vi.waitFor(() => expect(answer).toBeDefined())
    serve(fictionalSnapshot(newerFamily()), '"two"')
    const refreshed = store.refresh()
    await vi.waitFor(() => expect(store.version()).toBe('"two"'))
    await new Promise((resolve) => setTimeout(resolve))
    answer()
    await Promise.all([cutoff, refreshed])

    expect(cache.entries.get('family')).toMatchObject({ etag: '"two"', legendCutoffYear: 1900 })
  })

  it('test_a_slow_old_answer_never_overwrites_a_newer_one', async () => {
    const pending: { viewerId: string; answer: (value: unknown) => void }[] = []
    const engine: TreeEngine = {
      // Who is alive is asked while the tree opens, and answered at once: the slow ones are the rest.
      ask: ({ kind, viewerId }) =>
        kind === 'living'
          ? Promise.resolve({ ids: [], told: false } as never)
          : new Promise((resolve) =>
              pending.push({ viewerId, answer: resolve as (value: unknown) => void })
            ),
      close: () => undefined,
    }
    const store = visit({ load: async () => engine })
    await store.open('family')
    const summary = asked(() => store.summary())
    TestBed.tick()
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    store.chooseViewer('dad')
    TestBed.tick()
    await vi.waitFor(() => expect(pending).toHaveLength(2))

    const [older, newer] = pending
    newer.answer(newer.viewerId)
    await vi.waitFor(() => expect(summary.value()).toBe('dad'))
    older.answer(older.viewerId)
    await new Promise((resolve) => setTimeout(resolve))

    expect(summary.value()).toBe('dad')
  })

  it('test_questions_without_input_stay_idle', async () => {
    const store = await visitAndOpen()
    const search = asked(() => store.search(() => ' '))
    const person = asked(() => store.person(() => undefined))
    TestBed.tick()

    expect([search.status(), person.status()]).toEqual(['idle', 'idle'])
  })

  describe('on a first visit', () => {
    it('test_the_sides_of_the_family_are_asked_of_the_worker', async () => {
      const store = await visitAndOpen()

      expect(await value(asked(() => store.sides()))).toMatchObject({
        paternal: { parent: { id: 'dad' }, title: { kind: 'surname', surname: 'Glimworth' } },
        maternal: { parent: { id: 'mum' }, title: { kind: 'surname', surname: 'Ñandrél' } },
      })
    })

    it('test_a_typed_name_is_asked_with_its_side_and_a_few_are_offered', async () => {
      const store = await visitAndOpen()
      const typed = { name: 'zelpha glimworth', side: 'maternal' as const }

      const who = await value(asked(() => store.whoMayBe(() => typed)))

      expect(who.candidates.map(({ person }) => person.id)).toEqual(['root'])
      expect(questions().at(-1)).toMatchObject({ kind: 'whoMayBe', ...typed, limit: 8, page: 0 })
      expect(NAMES_OFFERED).toBe(8)
    })

    it('test_the_next_page_of_a_typed_name_is_asked_by_its_number', async () => {
      const store = await visitAndOpen()
      const typed = { name: 'zelpha glimworth', side: 'maternal' as const, page: 1 }

      const who = await value(asked(() => store.whoMayBe(() => typed)))
      await value(asked(() => store.parentsMayBe(() => ({ ...typed, page: 2 }))))

      expect([who.candidates, who.total, who.page]).toEqual([[], 1, 1])
      expect(questions().at(-2)).toMatchObject({ kind: 'whoMayBe', limit: 8, page: 1 })
      expect(questions().at(-1)).toMatchObject({ kind: 'parentsMayBe', limit: 8, page: 2 })
    })

    it('test_a_pasted_text_is_cut_to_the_letters_of_a_name_before_it_is_asked', async () => {
      const store = await visitAndOpen()
      // Longer than the worker takes a text: uncut, the worker would refuse the question.
      const pasted = `zelpha glimworth ${'z'.repeat(1500)}`

      const who = await value(asked(() => store.whoMayBe(() => ({ name: pasted, side: 'both' }))))
      const parents = await value(
        asked(() => store.parentsMayBe(() => ({ name: pasted, side: 'both' })))
      )

      expect([who.total, parents.total]).toEqual([0, expect.any(Number)])
      const names = questions()
        .slice(-2)
        .map((question) => (question as unknown as { name: string }).name)
      expect(names).toEqual([pasted.slice(0, 400), pasted.slice(0, 400)])
    })

    it('test_whose_child_somebody_may_be_is_asked_with_the_year_of_today', async () => {
      const store = await visitAndOpen()
      const typed = { name: 'Dorvan Glimworth Ñandrél', side: 'unknown' as const }

      const parents = await value(asked(() => store.parentsMayBe(() => typed)))

      expect(parents.suggestions[0]).toMatchObject({
        kind: 'couple',
        viewer: { personId: 'dad', line: ['father'], partnerId: 'mum' },
      })
      expect(questions().at(-1)).toMatchObject({
        ...{ kind: 'parentsMayBe', ...typed, limit: 8, page: 0, except: null },
        thisYear: new Date().getFullYear(),
      })
    })

    it('test_whoever_the_visitor_said_they_are_goes_with_the_question_and_is_left_out', async () => {
      const store = await visitAndOpen()
      const typed = { name: 'Dorvan Glimworth Ñandrél', side: 'unknown' as const, except: 'dad' }

      const parents = await value(asked(() => store.parentsMayBe(() => typed)))

      expect(questions().at(-1)).toMatchObject({ kind: 'parentsMayBe', except: 'dad' })
      const offered = parents.suggestions.flatMap(({ person, partner, beside }) =>
        [person, partner, ...beside].map((one) => one?.id)
      )
      expect(offered).not.toContain('dad')
      expect(offered).toContain('mum')
    })

    it('test_nothing_is_asked_while_no_name_was_typed', async () => {
      const store = await visitAndOpen()
      const who = asked(() => store.whoMayBe(() => ({ name: '  ', side: 'both' })))
      const parents = asked(() => store.parentsMayBe(() => undefined))
      TestBed.tick()

      expect([who.status(), parents.status()]).toEqual(['idle', 'idle'])
    })
  })

  it('test_blocked_local_storage_keeps_the_viewer_for_this_visit', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const store = await visitAndOpen()
    store.chooseViewer('dad')

    expect(store.viewer()).toBe('dad')
  })

  it('test_bigint_never_reaches_json', async () => {
    const hasBigint = (thing: unknown): boolean =>
      typeof thing === 'bigint' ||
      (typeof thing === 'object' && thing !== null && Object.values(thing).some(hasBigint))
    const written = vi.spyOn(JSON, 'stringify')
    const store = await visitAndOpen()
    store.chooseViewer('dad')
    store.chooseViewer('root')
    const answers = [
      await value(asked(() => store.summary())),
      await value(asked(() => store.longestLines(() => ({ ranking: 'documented', limit: 2 })))),
      await value(asked(() => store.person(() => 'founder'))),
      await value(asked(() => store.search(() => 'vex'))),
      await value(asked(() => store.completeness())),
      await value(asked(() => store.pedigreeCollapse())),
      await value(asked(() => store.ancestorFan(() => 3))),
    ]
    const arguments_ = written.mock.calls.map(([thing]) => thing)
    written.mockRestore()

    expect(answers.map(hasBigint)).toEqual([false, false, true, false, true, true, false])
    expect(arguments_.filter(hasBigint)).toEqual([])
    expect([...cache.entries.values()].some(hasBigint)).toBe(false)
  })
})
