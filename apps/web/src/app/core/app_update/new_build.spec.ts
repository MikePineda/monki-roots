import { Component } from '@angular/core'
import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { SwUpdate } from '@angular/service-worker'
import { FakeSwUpdate } from '../../../testing/fake-sw-update'
import { setVisibility } from '../../../testing/page-visibility'
import { CLOCK } from '../clock'
import { KeptPlace } from '../navigation/kept_place'
import { NewBuild } from './new_build'
import { PAGE_RELOAD } from './page_reload'
import { UNTOUCHED_FOR_MS } from './untouched_page'

@Component({ template: '' })
class Screen {}

@Component({ template: '<input type="search" [value]="text" />' })
class SearchScreen {
  protected readonly text = 'zorvan'
}

describe('NewBuild', () => {
  const reload = vi.fn()
  let now: number
  let worker: FakeSwUpdate

  /** A page load in the same tab. */
  async function load(url = '/thread?grandparent=2') {
    TestBed.resetTestingModule()
    worker = new FakeSwUpdate()
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'thread', component: Screen },
          { path: 'old-fan', redirectTo: 'fan' },
          { path: 'fan', component: Screen },
          { path: 'search', component: SearchScreen },
        ]),
        { provide: SwUpdate, useValue: worker },
        { provide: PAGE_RELOAD, useValue: reload },
        { provide: CLOCK, useValue: () => new Date(now) },
      ],
    })
    const build = TestBed.inject(NewBuild)
    build.watch()
    const harness = await RouterTestingHarness.create(url)
    document.body.append(harness.fixture.nativeElement as HTMLElement)
    const go = async (to: string, extras = {}) => {
      await TestBed.inject(Router).navigateByUrl(to, extras)
      await harness.fixture.whenStable()
    }
    return { build, go, harness }
  }
  const touch = () => window.dispatchEvent(new Event('pointerdown'))
  const openDialog = () => {
    const dialog = document.body.appendChild(document.createElement('dialog'))
    dialog.open = true
    return dialog
  }

  beforeEach(() => {
    now = 1_000
    localStorage.clear()
    sessionStorage.clear()
    reload.mockReset()
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { controller: {} } })
  })
  afterEach(() => {
    TestBed.resetTestingModule()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_a_page_nobody_has_touched_takes_the_new_build_at_once', async () => {
    await load()
    expect(worker.checkForUpdate).toHaveBeenCalledTimes(1)
    worker.ready('b')

    expect(reload).toHaveBeenCalledTimes(1)
    // The page is loaded again and not left: its address stays.
    expect(TestBed.inject(Router).url).toBe('/thread?grandparent=2')
  })

  it.each<[string, () => void]>([
    ['touched', touch],
    ['open for a while', () => (now += UNTOUCHED_FOR_MS)],
  ])('test_a_page_in_use_waits_and_says_so: %s', async (_, arrange) => {
    const { build } = await load()
    arrange()
    worker.ready('b')

    expect(reload).not.toHaveBeenCalled()
    expect(build.status()).toBe('ready')
  })

  it('test_the_next_move_to_another_screen_loads_that_address', async () => {
    const { go } = await load()
    touch()
    worker.ready('b')
    let address = ''
    reload.mockImplementation(() => (address = TestBed.inject(Location).path()))
    await go('/old-fan?place=4')

    expect(reload).toHaveBeenCalledTimes(1)
    expect(address).toBe('/fan?place=4')
  })

  it('test_a_filter_of_the_same_screen_is_no_move', async () => {
    const { go } = await load()
    touch()
    worker.ready('b')
    await go('/thread?grandparent=3')

    expect(reload).not.toHaveBeenCalled()
  })

  it('test_going_back_is_left_alone_because_it_brings_a_place_back', async () => {
    const { go, harness } = await load()
    TestBed.inject(Router).setUpLocationChangeListener()
    await go('/fan')
    touch()
    worker.ready('b')
    TestBed.inject(Location).back()
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toContain('/thread'))
    await harness.fixture.whenStable()
    expect(reload).not.toHaveBeenCalled()

    await go('/fan')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_hiding_the_tab_takes_the_new_build_and_keeps_the_place', async () => {
    await load()
    touch()
    worker.ready('b')
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1234.4)
    setVisibility('hidden')
    expect(reload).toHaveBeenCalledTimes(1)

    await load()
    expect(TestBed.inject(KeptPlace).take()).toBe(1234)
  })

  it('test_a_build_that_arrives_in_a_hidden_tab_is_taken_at_once', async () => {
    await load()
    touch()
    setVisibility('hidden')
    worker.ready('b')

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_nothing_unfinished_is_interrupted_and_the_build_waits_on', async () => {
    const { build, go } = await load()
    const dialog = openDialog()
    worker.ready('b')
    setVisibility('hidden')
    setVisibility('visible')
    await go('/fan')
    expect(reload).not.toHaveBeenCalled()
    expect(build.status()).toBe('ready')

    dialog.remove()
    setVisibility('hidden')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_a_screen_that_opens_with_a_text_in_it_is_not_loaded_again', async () => {
    const { go } = await load()
    touch()
    worker.ready('b')
    await go('/search')
    expect(reload).not.toHaveBeenCalled()

    // The text goes with its screen.
    await go('/fan')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_the_person_can_take_it_now_whatever_is_open', async () => {
    const { build } = await load()
    openDialog()
    worker.ready('b')
    build.take()

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_a_build_put_aside_is_not_offered_again_and_still_arrives_by_itself', async () => {
    const { build, go } = await load()
    touch()
    worker.ready('b')
    expect(build.offer()).toBe('ready')
    build.putAside()
    expect(build.offer()).toBe('none')
    worker.ready('b')
    expect(build.offer()).toBe('none')
    expect(reload).not.toHaveBeenCalled()

    await go('/fan')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_a_build_put_aside_stays_so_when_the_tab_loads_the_old_one_again', async () => {
    const first = await load()
    touch()
    worker.ready('b')
    first.build.putAside()

    const { build } = await load()
    touch()
    worker.ready('b')
    expect([build.status(), build.offer()]).toEqual(['ready', 'none'])
  })

  it('test_a_later_build_is_offered_after_one_was_put_aside', async () => {
    const { build } = await load()
    touch()
    worker.ready('b')
    build.putAside()
    worker.ready('c')

    expect(build.offer()).toBe('ready')
  })

  it('test_a_broken_copy_cannot_be_put_aside', async () => {
    const { build } = await load()
    touch()
    worker.ready('b')
    build.putAside()
    worker.breakDown()
    expect(build.offer()).toBe('broken')

    build.putAside()
    expect(build.offer()).toBe('broken')
  })

  it('test_a_tab_never_loads_itself_twice_for_the_same_build', async () => {
    await load()
    worker.ready('b')
    worker.ready('b')
    setVisibility('hidden')
    expect(reload).toHaveBeenCalledTimes(1)
    setVisibility('visible')

    // The new build did not take: this page load is the old one again.
    const again = await load()
    worker.ready('b')
    setVisibility('hidden')
    await again.go('/fan')
    expect(reload).toHaveBeenCalledTimes(1)
    expect(again.build.status()).toBe('none')
    setVisibility('visible')

    worker.ready('c')
    expect(reload).toHaveBeenCalledTimes(2)
    // Nor for one before the last.
    await load()
    worker.ready('b')
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('test_a_build_the_person_took_is_remembered_too', async () => {
    const { build } = await load()
    touch()
    worker.ready('b')
    build.take()
    const again = await load()
    worker.ready('b')

    expect(reload).toHaveBeenCalledTimes(1)
    expect(again.build.status()).toBe('none')
  })

  it.each(['setItem', 'getItem'] as const)(
    'test_a_tab_that_cannot_remember_does_nothing: %s',
    async (method) => {
      const { build, go } = await load()
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error('blocked')
      })
      worker.ready('b')
      setVisibility('hidden')
      await go('/fan')

      expect(reload).not.toHaveBeenCalled()
      expect(build.status()).toBe('none')
    }
  )

  it('test_a_broken_copy_offers_the_reload_and_does_not_do_it', async () => {
    const { build } = await load()
    worker.breakDown()
    expect(build.status()).toBe('broken')
    expect(reload).not.toHaveBeenCalled()
    // Worse than old: a newer build does not take the warning away.
    touch()
    worker.ready('b')
    expect(build.status()).toBe('broken')

    build.take()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_other_news_of_the_worker_change_nothing', async () => {
    const { build } = await load()
    worker.versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } })
    worker.versionUpdates.next({ type: 'NO_NEW_VERSION_DETECTED', version: { hash: 'a' } })
    worker.versionUpdates.next({
      ...{ type: 'VERSION_INSTALLATION_FAILED', version: { hash: 'b' }, error: 'no space' },
    })

    expect(build.status()).toBe('none')
    expect(reload).not.toHaveBeenCalled()
  })

  it('test_who_looks_at_the_tree_the_theme_and_the_language_stay', async () => {
    const chosen = {
      'monkiroots:viewer:glim': 'dad',
      'monkiroots:theme': 'dark',
      'monkiroots:language': 'en',
    }
    for (const [key, value] of Object.entries(chosen)) localStorage.setItem(key, value)
    await load()
    worker.ready('b')

    expect(reload).toHaveBeenCalledTimes(1)
    expect({ ...localStorage }).toEqual(chosen)
  })
})
