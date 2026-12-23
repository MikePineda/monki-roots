import { TestBed } from '@angular/core/testing'
import type { TreeSummary } from '@monkiroots/shared'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { ON_PAGE_RESTORED } from '../navigation/page_restored'
import { OpenedTrees } from '../opened_trees/opened_trees'
import { SNAPSHOT_CACHE } from './snapshot_cache'
import { TreeGate } from './tree_gate'
import { TREE_LOCK_CHANNEL, type TreeLockChannel } from './tree_lock_channel'
import { TreeStore } from './tree.store'

describe('TreeGate', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let otherTab: TreeLockChannel
  let restorePage: () => void

  const visit = () => {
    TestBed.resetTestingModule()
    const tabs = new FakeBrowserTabs()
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
      ],
    })
    return TestBed.inject(TreeGate)
  }
  const visitAndOpen = async (slug = 'glim') => {
    const gate = visit()
    await gate.open(slug)
    return gate
  }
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
    expect(localStorage).toHaveLength(0)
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
})
