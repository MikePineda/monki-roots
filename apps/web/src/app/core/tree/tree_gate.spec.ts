import { Location } from '@angular/common'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { TreeSummary, VisitorAnswer } from '@monkiroots/shared'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { ON_PAGE_RESTORED } from '../navigation/page_restored'
import { OpenedTrees } from '../opened_trees/opened_trees'
import { TourMemory, tourStorageKey } from '../tour/tour_memory'
import { cameByLinkKey } from '../visitor/came_by_link'
import { KeptLink } from '../visitor/kept_link'
import { LivingLinkStore, livingLinkKey } from '../visitor/living_link_store'
import { UnsentNotes } from '../visitor/unsent_notes'
import { VisitorAnswers } from '../visitor/visitor_answers'
import { waitingAnswerKey, WaitingAnswers } from '../visitor/waiting_answers'
import { SavedTrees } from './saved_trees'
import { SNAPSHOT_CACHE } from './snapshot_cache'
import { TreeGate } from './tree_gate'
import { TREE_LOCK_CHANNEL, type TreeLockChannel } from './tree_lock_channel'
import { TreeStore } from './tree.store'
import { viewerStorageKey } from './viewer.storage'

describe('TreeGate', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let tabs: FakeBrowserTabs
  let otherTab: TreeLockChannel
  let restorePage: () => void

  const visit = () => {
    TestBed.resetTestingModule()
    tabs = new FakeBrowserTabs()
    otherTab = tabs.newTab()
    TestBed.configureTestingModule({
      providers: [
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        {
          provide: ON_PAGE_RESTORED,
          useValue: (restored: () => void) => {
            restorePage = restored
            return () => undefined
          },
        },
        // Whatever goes through `HttpClient` is answered by the test, and nothing does unasked.
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    })
    return TestBed.inject(TreeGate)
  }
  const visitAndOpen = async (slug = 'glim') => {
    const gate = visit()
    await gate.open(slug)
    return gate
  }
  /** A second tab of this browser: a gate and a store of its own, which hear the first ones. */
  const secondTab = () =>
    createEnvironmentInjector(
      [
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        ...[TreeGate, TreeStore, SavedTrees, OpenedTrees],
      ],
      TestBed.inject(EnvironmentInjector)
    ).get(TreeGate)
  const settled = (gate: TreeGate, screen: string) =>
    vi.waitFor(() => expect(gate.screen()).toBe(screen))

  beforeEach(() => {
    localStorage.clear()
    cache = new MemorySnapshotCache()
    server = new FakeTreeServer()
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_a_locked_tree_asks_for_the_passphrase_and_says_its_name', async () => {
    const gate = visit()
    const opened = gate.open('glim')
    expect(gate.screen()).toBe('loading')
    await opened

    expect(gate.screen()).toBe('unlock')
    expect(gate.treeName()).toBe('Familia Glimworth')
    expect(TestBed.inject(OpenedTrees).list()).toEqual([])
  })

  it('test_the_right_passphrase_opens_the_tree_and_remembers_it', async () => {
    const gate = await visitAndOpen()

    expect((await gate.unlock('wrong')).kind).toBe('wrong_passphrase')
    expect(gate.screen()).toBe('unlock')
    expect((await gate.unlock(PASSPHRASE)).kind).toBe('unlocked')
    await settled(gate, 'tree')

    expect(TestBed.inject(OpenedTrees).list()).toEqual([
      { slug: 'glim', name: 'Familia Glimworth' },
    ])
    expect(TestBed.inject(TreeStore).legendCutoffYear()).toBe(1400)
    expect(cache.entries.get('glim')?.legendCutoffYear).toBe(1400)
  })

  it('test_an_unlocked_tree_without_an_import_is_empty_not_locked', async () => {
    server.snapshotVersion = null
    const gate = await visitAndOpen()
    await gate.unlock(PASSPHRASE)

    await settled(gate, 'empty')
  })

  it('test_an_unknown_tree_is_not_found_and_leaves_the_list', async () => {
    server.unlocked = true
    await visitAndOpen()
    server.exists = false
    const gate = await visitAndOpen()

    expect(gate.screen()).toBe('not_found')
    expect(TestBed.inject(OpenedTrees).list()).toEqual([])
    expect(cache.entries.size).toBe(0)
  })

  it.each(['the page that is open', 'the next visit'])(
    'test_a_tree_whose_address_changed_leaves_nothing_on_the_device: %s',
    async (when) => {
      server.unlocked = true
      let gate = await visitAndOpen()
      await settled(gate, 'tree')
      const store = TestBed.inject(TreeStore)
      store.chooseViewer('dad')
      TestBed.inject(TourMemory).remember('glim')
      TestBed.inject(WaitingAnswers).write('glim', '{}')
      const expiresAt = new Date(Date.now() + 86_400_000).toISOString()
      TestBed.inject(LivingLinkStore).write('glim', { id: 1, secret: FAKE_SECRET, expiresAt })
      const notes = TestBed.inject(UnsentNotes)
      notes.keep('glim', { personId: null, page: null, text: 'Not right.' })
      const keys = () => Object.keys(localStorage).filter((key) => key.endsWith(':glim'))
      expect(keys().sort()).toEqual(
        [
          ...[cameByLinkKey('glim'), livingLinkKey('glim'), tourStorageKey('glim')],
          ...[viewerStorageKey('glim'), waitingAnswerKey('glim')],
        ].sort()
      )
      expect(cache.entries.size).toBe(1)

      server.exists = false
      if (when === 'the next visit') gate = await visitAndOpen()
      else await gate.open('glim')
      await settled(gate, 'not_found')
      await vi.waitFor(() => expect(cache.entries.size).toBe(0))

      expect(JSON.stringify({ ...localStorage })).not.toMatch(/glim/i)
      expect(gate.treeName()).toBe('')
      expect(gate.isGuest()).toBe(false)
      expect(TestBed.inject(OpenedTrees).list()).toEqual([])
      expect(TestBed.inject(UnsentNotes).read('glim')).toBeNull()
      expect(TestBed.inject(TreeStore).viewer()).toBeNull()
    }
  )

  it('test_a_tab_that_hears_that_its_tree_was_closed_finds_out_that_it_is_not_there', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    await settled(gate, 'tree')
    server.exists = false
    // Another tab went to the address and was told so.
    otherTab.announce('glim')

    await settled(gate, 'not_found')
    expect(gate.treeName()).toBe('')
  })

  it('test_two_tabs_at_an_address_that_is_gone_stop_asking_and_find_the_tree_that_takes_it', async () => {
    server.unlocked = true
    const here = await visitAndOpen()
    const there = secondTab()
    await there.open('glim')
    await settled(here, 'tree')
    await settled(there, 'tree')
    server.exists = false
    const before = server.requests.length
    // Tabs that never stop asking would fill the memory before any `expect`: the network ends.
    vi.mocked(fetch).mockImplementation((...request) => {
      if (server.requests.length - before > 50) server.online = false
      return server.fetch(...request)
    })

    // Only this tab goes to the address again: the other one hears it.
    await here.open('glim')
    await settled(here, 'not_found')
    await settled(there, 'not_found')
    await new Promise((resolve) => setTimeout(resolve, 100))
    // The summary and the snapshot here, the summary there, and one more when they cross.
    expect(server.requests.length - before).toBeLessThanOrEqual(4)

    // Both know by now, and each may ask again when somebody tries.
    const known = server.requests.length
    await Promise.all([here.open('glim'), there.open('glim')])
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(server.requests.length - known).toBeLessThanOrEqual(8)
    expect([here.screen(), there.screen()]).toEqual(['not_found', 'not_found'])

    // Another tree takes the address.
    server.exists = true
    server.unlocked = false
    await there.open('glim')
    await settled(there, 'unlock')
    const reloaded = await visitAndOpen()
    await settled(reloaded, 'unlock')
    expect(reloaded.treeName()).toBe('Familia Glimworth')
  })

  it('test_without_network_and_copy_the_screen_says_so_and_recovers', async () => {
    server.online = false
    const gate = await visitAndOpen()
    expect(gate.screen()).toBe('offline')

    server.online = true
    await gate.open('glim')

    expect(gate.screen()).toBe('unlock')
  })

  it('test_closing_the_tree_forgets_it_on_this_device', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    TestBed.inject(TreeStore).chooseViewer('dad')
    expect(gate.screen()).toBe('tree')
    expect(cache.entries.size).toBe(1)

    expect((await gate.close()).kind).toBe('locked')

    expect(server.unlocked).toBe(false)
    expect(gate.screen()).toBe('unlock')
    expect(gate.treeName()).toBe('Familia Glimworth')
    expect(cache.entries.size).toBe(0)
    // Nothing of the tree or of who looked: only that the way back is a link.
    expect({ ...localStorage }).toEqual({ [cameByLinkKey('glim')]: '1' })
    expect(TestBed.inject(TreeStore).version()).toBeNull()
  })

  it('test_a_tree_the_server_could_not_lock_stays_open', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    server.online = false

    expect((await gate.close()).kind).toBe('offline')

    expect(gate.screen()).toBe('tree')
    expect(cache.entries.size).toBe(1)
  })

  it('test_a_summary_from_before_closing_does_not_bring_the_tree_back', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    let answer!: (response: Response) => void
    server.nextSummary = new Promise((resolve) => (answer = resolve))
    const again = gate.open('glim')
    await gate.close()
    const late: TreeSummary = { ...server.summary(), unlocked: true, snapshotVersion: 1 }
    answer(new Response(JSON.stringify(late), { status: 200 }))
    await again

    expect(gate.screen()).toBe('unlock')
    expect(TestBed.inject(OpenedTrees).list()).toEqual([])
  })

  it('test_a_tree_closed_in_another_tab_asks_for_the_passphrase_here', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    expect(gate.screen()).toBe('tree')

    otherTab.announce('other')
    expect(gate.screen()).toBe('tree')
    otherTab.announce('glim')

    expect(gate.screen()).toBe('unlock')
    expect(gate.treeName()).toBe('Familia Glimworth')
    expect(TestBed.inject(OpenedTrees).list()).toEqual([])
  })

  it('test_a_tree_closed_elsewhere_before_its_name_is_known_asks_again', async () => {
    server.unlocked = true
    const gate = visit()
    server.nextSummary = new Promise(() => undefined)
    void gate.open('glim')
    await vi.waitFor(() => expect(server.nextSummary).toBeNull())
    server.unlocked = false
    otherTab.announce('glim')

    await settled(gate, 'unlock')
    expect(gate.treeName()).toBe('Familia Glimworth')
  })

  it('test_a_restored_page_shows_nothing_until_the_server_says_so', async () => {
    server.unlocked = true
    const gate = await visitAndOpen()
    server.unlocked = false
    restorePage()

    expect(gate.screen()).toBe('loading')
    await settled(gate, 'unlock')
    expect(cache.entries.size).toBe(0)
  })

  describe('by a personal link', () => {
    it('test_coming_in_by_a_link_loads_the_tree_as_its_passphrase_does', async () => {
      const gate = await visitAndOpen()
      expect(gate.screen()).toBe('unlock')
      // The server exchanged the link: this browser has the cookie of the tree.
      server.unlocked = true

      await gate.entered(server.summary())

      await settled(gate, 'tree')
      expect(TestBed.inject(OpenedTrees).list()).toEqual([
        { slug: 'glim', name: 'Familia Glimworth' },
      ])
      expect(TestBed.inject(TreeStore).legendCutoffYear()).toBe(1400)
      expect(server.requests.filter((request) => request.includes('/unlock'))).toEqual([])
    })

    it('test_a_link_opened_before_the_page_of_its_tree_shows_that_tree', async () => {
      const gate = visit()
      server.unlocked = true

      await gate.entered(server.summary())

      await settled(gate, 'tree')
      expect(gate.treeName()).toBe('Familia Glimworth')
    })

    it('test_an_older_look_at_the_tree_does_not_close_it_again', async () => {
      const gate = visit()
      let answer!: (response: Response) => void
      server.nextSummary = new Promise((resolve) => (answer = resolve))
      const opened = gate.open('glim')
      const locked = new Response(JSON.stringify(server.summary()), { status: 200 })
      server.unlocked = true
      await gate.entered(server.summary())
      // What the server said before the link was exchanged arrives now.
      answer(locked)
      await opened

      await settled(gate, 'tree')
    })
  })

  describe('whoever keeps the tree', () => {
    it('test_the_browser_that_has_the_passphrase_keeps_the_tree', async () => {
      server.keeper = true
      const gate = await visitAndOpen()
      expect([gate.keeperOf(), gate.isKeeper()]).toEqual([null, false])

      await gate.unlock(PASSPHRASE)
      expect([gate.keeperOf(), gate.isKeeper()]).toEqual(['glim', true])

      await gate.close()
      expect([gate.keeperOf(), gate.isKeeper()]).toEqual([null, false])
    })

    it('test_whoever_came_in_by_a_link_does_not', async () => {
      server.unlocked = true
      const gate = await visitAndOpen()

      await settled(gate, 'tree')
      expect([gate.keeperOf(), gate.isKeeper()]).toEqual([null, false])
    })

    it.each([
      ['keeper', true, true, true],
      ['guest', true, false, false],
      ['keeper whose tree is locked', false, true, false],
    ])(
      'test_an_address_of_the_keeper_asks_who_keeps_the_tree_before_it_is_open: %s',
      async (_, unlocked, keeper, keeps) => {
        Object.assign(server, { unlocked, keeper })
        const gate = visit()

        expect(await gate.keeps('glim')).toBe(keeps)
        // Nothing but what any address of the tree asks.
        expect(server.requests).toEqual(['GET /api/v1/trees/glim'])
      }
    )

    it('test_an_open_tree_is_not_asked_again_who_keeps_it', async () => {
      Object.assign(server, { unlocked: true, keeper: true })
      const gate = await visitAndOpen()
      await settled(gate, 'tree')
      const asked = server.requests.length

      expect(await gate.keeps('glim')).toBe(true)
      expect(server.requests).toHaveLength(asked)
    })

    it('test_a_guest_is_a_guest_without_a_connection_too', async () => {
      server.unlocked = true
      await settled(await visitAndOpen(), 'tree')
      server.online = false
      const later = await visitAndOpen()
      await settled(later, 'tree')

      expect([later.isGuest(), later.isKeeper()]).toEqual([true, false])
    })

    it('test_a_guest_whose_link_was_withdrawn_with_the_app_closed_was_a_guest', async () => {
      server.unlocked = true
      await settled(await visitAndOpen(), 'tree')
      server.unlocked = false
      const later = await visitAndOpen()
      await settled(later, 'unlock')

      expect([later.wasGuest(), later.isGuest()]).toEqual([true, false])
    })

    it('test_a_tree_that_is_not_there_any_more_is_forgotten_with_how_they_came', async () => {
      localStorage.setItem(cameByLinkKey('gone'), '1')
      localStorage.setItem(cameByLinkKey('glim'), '1')
      await visitAndOpen('gone')

      expect(localStorage.getItem(cameByLinkKey('gone'))).toBeNull()
      expect(localStorage.getItem(cameByLinkKey('glim'))).toBe('1')
    })

    it('test_the_passphrase_makes_a_keeper_of_whoever_was_a_guest_for_good', async () => {
      server.unlocked = true
      const gate = await visitAndOpen()
      await settled(gate, 'tree')
      await gate.close()
      expect(gate.wasGuest()).toBe(true)
      await gate.unlock(PASSPHRASE)
      await gate.close()
      expect(gate.wasGuest()).toBe(false)

      server.online = false
      expect((await visitAndOpen()).isGuest()).toBe(false)
    })

    it('test_whoever_says_they_keep_the_tree_finds_its_door_in_this_visit_only', async () => {
      server.unlocked = true
      const gate = await visitAndOpen()
      await settled(gate, 'tree')
      await gate.close()
      gate.showDoor(true)
      expect(gate.wasGuest()).toBe(false)
      gate.showDoor(false)
      expect(gate.wasGuest()).toBe(true)
    })

    it('test_a_device_that_was_never_inside_is_no_guest', async () => {
      const gate = await visitAndOpen()
      await settled(gate, 'unlock')

      expect([gate.wasGuest(), gate.isGuest()]).toEqual([false, false])
    })

    it('test_without_a_connection_nobody_is_known_to_keep_a_tree', async () => {
      server.online = false
      expect(await visit().keeps('glim')).toBe(false)
    })
  })

  describe('what a visitor said while there was no connection', () => {
    const answer: VisitorAnswer = {
      ...{ name: 'Tavrik Glimworth', side: 'paternal' },
      identity: { kind: 'person', personId: 'brother' },
    }
    const sent = () =>
      TestBed.inject(HttpTestingController).match(
        ({ method, url }) => method === 'PUT' && url === '/api/v1/trees/glim/visitor'
      )

    it('test_it_goes_when_the_tree_is_found_open_and_nobody_is_asked_again', async () => {
      localStorage.setItem(waitingAnswerKey('glim'), JSON.stringify(answer))
      server.unlocked = true
      const gate = await visitAndOpen()
      await settled(gate, 'tree')

      const [request, ...others] = await vi.waitFor(() => {
        const requests = sent()
        expect(requests).toHaveLength(1)
        return requests
      })
      request.flush({ ...answer, id: 1, invitationId: 2, createdAt: '', updatedAt: '' })

      expect(request.request.body).toEqual(answer)
      expect(others).toEqual([])
      await vi.waitFor(() => expect(localStorage.getItem(waitingAnswerKey('glim'))).toBeNull())
    })

    it('test_a_tree_the_server_reports_locked_sends_nothing_and_keeps_nothing', async () => {
      localStorage.setItem(waitingAnswerKey('glim'), JSON.stringify(answer))
      const gate = visit()
      const sending = vi.spyOn(TestBed.inject(VisitorAnswers), 'sendWaiting')
      const ended = vi.spyOn(TestBed.inject(VisitorAnswers), 'forget')
      await gate.open('glim')
      await settled(gate, 'unlock')
      await new Promise((resolve) => setTimeout(resolve))

      // Locked by the server is the end of the visit, as a lock on this device is: nothing
      // is sent for it, and the name that waited is wiped with everything else of the tree.
      expect(sending).not.toHaveBeenCalled()
      expect(sent()).toEqual([])
      expect(ended).toHaveBeenCalledWith('glim')
      expect(localStorage.getItem(waitingAnswerKey('glim'))).toBeNull()
    })

    it('test_a_tree_found_open_sends_once_and_a_lock_ends_what_the_visit_tried', async () => {
      server.unlocked = true
      const gate = visit()
      const sending = vi.spyOn(TestBed.inject(VisitorAnswers), 'sendWaiting')
      const ended = vi.spyOn(TestBed.inject(VisitorAnswers), 'forget')
      await gate.open('glim')
      await settled(gate, 'tree')

      expect(sending.mock.calls).toEqual([['glim']])
      expect(ended).not.toHaveBeenCalled()
      const closed = gate.timesClosed('glim')

      await gate.close()
      expect(ended).toHaveBeenCalledWith('glim')
      expect(gate.timesClosed('glim')).toBeGreaterThan(closed)
      expect(sending.mock.calls).toEqual([['glim']])
    })

    it('test_a_lock_in_another_tab_ends_the_visit_here_too', async () => {
      server.unlocked = true
      const gate = visit()
      const ended = vi.spyOn(TestBed.inject(VisitorAnswers), 'forget')
      await gate.open('glim')
      await settled(gate, 'tree')
      const closed = gate.timesClosed('glim')

      server.unlocked = false
      otherTab.announce('glim')

      await vi.waitFor(() => expect(ended).toHaveBeenCalledWith('glim'))
      expect(gate.timesClosed('glim')).toBeGreaterThan(closed)
    })

    it('test_another_tree_locked_in_another_tab_closes_nothing_of_this_one', async () => {
      server.unlocked = true
      const gate = await visitAndOpen()
      await settled(gate, 'tree')
      const closed = gate.timesClosed('glim')

      otherTab.announce('other')

      expect(gate.timesClosed('other')).toBe(1)
      expect(gate.timesClosed('glim')).toBe(closed)
    })
  })

  describe('the link this device gives to the family, after a reload', () => {
    const DAY = 24 * 60 * 60 * 1000
    /** Stored by a page of before: nothing of this one has asked for it. */
    const store = (slug: string, days = 20) =>
      localStorage.setItem(
        livingLinkKey(slug),
        JSON.stringify({
          ...{ id: 4, secret: FAKE_SECRET },
          expiresAt: new Date(Date.now() + days * DAY).toISOString(),
        })
      )
    const stored = (slug = 'glim') => localStorage.getItem(livingLinkKey(slug))
    const visitInside = async () => {
      store('glim')
      store('moor')
      server.unlocked = true
      const gate = await visitAndOpen()
      await settled(gate, 'tree')
      expect(stored()).not.toBeNull()
      return gate
    }

    it('test_locking_the_tree_here_drops_it_and_leaves_the_one_of_another_tree', async () => {
      const gate = await visitInside()

      expect(await gate.close()).toEqual({ kind: 'locked' })
      expect(stored()).toBeNull()
      expect(stored('moor')).not.toBeNull()
    })

    it('test_a_lock_in_another_tab_drops_it', async () => {
      await visitInside()
      otherTab.announce('glim')

      expect(stored()).toBeNull()
    })

    it.each(['locked', 'gone'])('test_a_tree_that_is_found_%s_drops_it', async (how) => {
      store('glim')
      server.exists = how === 'locked'
      await visitAndOpen()

      expect(stored()).toBeNull()
    })

    it('test_a_tree_that_only_its_snapshot_says_is_locked_drops_it', async () => {
      store('glim')
      server.nextSummary = Promise.reject(new TypeError('fetch failed'))
      await visitAndOpen()

      expect(stored()).toBeNull()
    })

    it('test_coming_in_by_another_link_drops_it', async () => {
      const gate = await visitInside()
      await gate.entered(server.summary())

      expect(stored()).toBeNull()
    })

    it('test_one_whose_day_came_does_not_stay_on_the_device', async () => {
      store('glim', -1)
      server.unlocked = true
      await visitAndOpen()

      expect(stored()).toBeNull()
    })

    it('test_without_a_connection_it_stays', async () => {
      store('glim')
      server.online = false
      await visitAndOpen()

      expect(stored()).not.toBeNull()
    })
  })

  describe('a personal link that the page kept', () => {
    /** A page that came in by a link, read at its start, whose address no longer has it. */
    const visitByLink = (slug = 'glim') => {
      const gate = visit()
      const address = TestBed.inject(Location)
      address.replaceState(`/t/${slug}/invitacion#${FAKE_SECRET}`)
      const kept = TestBed.inject(KeptLink)
      kept.read()
      address.replaceState(`/t/${slug}/invitacion`)
      return { gate, kept }
    }

    it('test_a_tree_that_is_found_locked_keeps_it_as_every_newcomer_is_found', async () => {
      const { gate, kept } = visitByLink()
      await gate.open('glim')
      await settled(gate, 'unlock')
      await gate.open('glim')

      expect(kept.of('glim')).toBe(FAKE_SECRET)
    })

    it('test_locking_the_tree_here_forgets_it', async () => {
      server.unlocked = true
      const { gate, kept } = visitByLink()
      await gate.open('glim')
      await settled(gate, 'tree')
      expect(kept.of('glim')).toBe(FAKE_SECRET)

      expect(await gate.close()).toEqual({ kind: 'locked' })
      expect(kept.of('glim')).toBeNull()
    })

    it('test_a_lock_in_another_tab_forgets_it_and_the_lock_of_another_tree_does_not', async () => {
      server.unlocked = true
      const { gate, kept } = visitByLink()
      await gate.open('glim')
      await settled(gate, 'tree')

      otherTab.announce('moor')
      expect(kept.of('glim')).toBe(FAKE_SECRET)
      otherTab.announce('glim')
      expect(kept.of('glim')).toBeNull()
    })

    it('test_a_tree_that_is_not_there_forgets_it', async () => {
      server.exists = false
      const { gate, kept } = visitByLink()
      expect(kept.of('glim')).toBe(FAKE_SECRET)
      await gate.open('glim')
      await settled(gate, 'not_found')

      expect(kept.of('glim')).toBeNull()
    })
  })
})
