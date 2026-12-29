import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { asDesktop } from '../../../testing/desktop-window'
import { below } from '../../../testing/descendants-of'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { rememberViewer, notAFirstVisit } from '../../../testing/who-is-asked'
import { smallTree } from '@monkiroots/shared/testing'
import { appRoutes } from '../../app.routes'
import { tourStorageKey } from '../../core/tour/tour_memory'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TREE_LOCK_CHANNEL, type TreeLockChannel } from '../../core/tree/tree_lock_channel'
import { TreeGate } from '../../core/tree/tree_gate'
import { PagesMet } from '../../core/reading/pages_met'
import { TreeStore } from '../../core/tree/tree.store'
import { TOUR_VIEW, TreeTour } from './tree_tour'

const HOME = '/t/glim'

describe('TreeTour', () => {
  let server: FakeTreeServer
  let otherTab: TreeLockChannel
  let leaveDesktop: () => void

  async function visit(url = HOME, view?: () => Promise<never>) {
    TestBed.resetTestingModule()
    const tabs = new FakeBrowserTabs()
    otherTab = tabs.newTab()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        ...(view ? [{ provide: TOUR_VIEW, useValue: view }] : []),
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    // As the app does at its start: from then on the router hears of "back".
    TestBed.inject(Router).setUpLocationChangeListener()
    await harness.navigateByUrl(url)
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    const appears = (id: string) =>
      vi.waitFor(() => {
        expect(find(id), id).not.toBeNull()
        return find(id)!
      })
    const press = async (id: string) => {
      const button = await appears(id)
      button.focus()
      button.click()
      await harness.fixture.whenStable()
    }
    const dialog = () => host.querySelector<HTMLDialogElement>('dialog[open]')
    const title = () => dialog()?.querySelector('h2')?.textContent?.trim()
    const says = (text: string) => vi.waitFor(() => expect(title()).toBe(text))
    const isOver = () => vi.waitFor(() => expect(dialog()).toBeNull())
    const url_ = () => TestBed.inject(Router).url
    const isAt = (where: string) => vi.waitFor(() => expect(url_()).toBe(where))
    const tour = TestBed.inject(TreeTour)
    return {
      ...{ harness, host, find, appears, press, dialog, title, says, isOver, isAt, tour },
      store: TestBed.inject(TreeStore),
      location: TestBed.inject(Location),
    }
  }

  beforeEach(() => {
    localStorage.clear()
    rememberViewer('dad')
    installFakeDialog()
    server = new FakeTreeServer()
    server.unlocked = true
    leaveDesktop = () => undefined
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    leaveDesktop()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  const TITLES = [
    es.tour.album.title.yours,
    es.tour.places.title,
    es.tour.person.title.phone,
    es.tour.search.title,
    es.tour.you.title,
  ]

  it('test_the_whole_tour_has_five_steps_and_ends_on_the_first_page', async () => {
    const { press, says, dialog, isAt, isOver } = await visit()
    await press('tour.offer.see')
    for (const [at, title] of TITLES.entries()) {
      await says(title)
      expect(spokenText(dialog())).toContain(`Paso ${at + 1} de 5`)
      await isAt(at === 2 ? `${HOME}/mi-gente/abanico` : `${HOME}?tour=1`)
      await press('tour.next')
    }

    await isOver()
    await isAt(HOME)
  })

  it('test_every_piece_that_a_step_points_at_is_in_its_page: phone', async () => {
    const { press, says, host } = await visit()
    await press('tour.offer.see')
    for (const [at, piece] of ['album', 'places', 'drawing', 'search', 'you'].entries()) {
      await says(TITLES[at])
      await vi.waitFor(() => expect(host.querySelector(`[data-tour="${piece}"]`)).not.toBeNull())
      await press('tour.next')
    }
  })

  it('test_the_first_destination_stays_the_current_one_while_the_tour_is_on_its_page', async () => {
    const { press, says, find } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])

    expect(find('nav.home')!.getAttribute('aria-current')).toBe('page')
    expect(find('rail.home')!.getAttribute('aria-current')).toBe('page')
  })

  it('test_every_piece_that_a_step_points_at_is_in_its_page: desktop', async () => {
    leaveDesktop = asDesktop({ rail: 'wide' })
    const { press, says, host } = await visit()
    await press('tour.offer.see')
    for (const [at, piece] of ['album', 'places', 'panel', 'search', 'you'].entries()) {
      await says(at === 2 ? es.tour.person.title.desktop : TITLES[at])
      await vi.waitFor(() => expect(host.querySelector(`[data-tour="${piece}"]`)).not.toBeNull())
      await press('tour.next')
    }
  })

  it('test_a_page_seen_under_the_tour_still_explains_itself_on_the_first_visit', async () => {
    const { press, says, isOver, find } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    await press('tour.next')
    await press('tour.next')
    await says(TITLES[2])
    await vi.waitFor(() => expect(find('howToRead')).not.toBeNull())
    await press('tour.skip')
    await isOver()

    expect(TestBed.inject(PagesMet).meet('fan')).toBe(true)
  })

  it('test_whoever_skips_is_where_they_were_with_the_focus_on_what_started_it', async () => {
    const { press, says, isOver, isAt, find, location } = await visit(`${HOME}/tu`)
    await press('tour.row')
    await says(TITLES[0])
    await press('tour.next')
    await press('tour.next')
    await says(TITLES[2])
    await press('tour.skip')

    await isOver()
    await isAt(`${HOME}/tu`)
    await vi.waitFor(() => expect(document.activeElement).toBe(find('tour.row')))
    expect(location.path()).toBe(`${HOME}/tu`)
  })

  it('test_back_leaves_the_tour_and_not_the_page_also_on_the_first_page', async () => {
    const { press, says, isOver, isAt, find, location } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    await press('tour.next')
    location.back()

    await isOver()
    await isAt(HOME)
    expect(find('cover.album')).not.toBeNull()
  })

  it('test_it_begins_at_the_first_step_wherever_it_is_started_from', async () => {
    const { press, says, isOver, isAt } = await visit(`${HOME}/tiempo/la-linea`)
    await press('rail.tour')
    await says(TITLES[0])
    await press('tour.next')
    await says(TITLES[1])
    await press('tour.skip')
    await isOver()
    await isAt(`${HOME}/tiempo/la-linea`)

    await press('rail.tour')
    await says(TITLES[0])
  })

  it.each(['tour.offer.see', 'tour.offer.no'])(
    'test_it_is_offered_until_it_is_answered_and_never_again: %s',
    async (answer) => {
      const first = await visit()
      await first.appears('tour.offer')
      const again = await visit()
      await again.press(answer)
      if (answer === 'tour.offer.see') await again.press('tour.skip')
      await vi.waitFor(() => expect(again.find('tour.offer')).toBeNull())

      const later = await visit()
      await later.appears('cover.fact')
      expect(later.find('tour.offer')).toBeNull()
    }
  )

  it('test_saying_no_leaves_the_keyboard_on_the_page', async () => {
    const { press, host } = await visit()
    await press('tour.offer.no')

    await vi.waitFor(() => expect(document.activeElement).toBe(host.querySelector('main')))
  })

  it('test_it_is_not_offered_to_whoever_did_not_say_who_they_are', async () => {
    notAFirstVisit()
    const { appears, find, store, harness } = await visit()
    await appears('cover.fact')
    expect(find('tour.offer')).toBeNull()

    store.chooseViewer('dad')
    await harness.fixture.whenStable()
    await appears('tour.offer')
  })

  it('test_a_tree_with_nobody_to_touch_has_four_steps_and_says_four', async () => {
    server.snapshot = fictionalSnapshot(
      smallTree({ root: { givenName: 'Zelpha', surname: 'Glimworth' } })
    )
    rememberViewer('root')
    const { press, says, dialog } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    expect(spokenText(dialog())).toContain('Paso 1 de 4')
    await press('tour.next')
    await press('tour.next')

    await says(TITLES[3])
    expect(spokenText(dialog())).toContain('Paso 3 de 4')
  })

  it('test_whoever_the_tree_does_not_have_is_told_what_a_dashed_circle_is', async () => {
    const { store, harness, press, says, dialog } = await visit()
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    store.chooseDescendantOf(below('dad', 1, 'mum'))
    expect(store.whoLooks()).toBe('outside')
    await harness.fixture.whenStable()
    await press('rail.tour')
    await says(TITLES[0])

    expect(spokenText(dialog())).toContain(es.tour.album.dashed)
  })

  it('test_a_reload_in_the_middle_finds_the_page_without_the_tour', async () => {
    localStorage.setItem(tourStorageKey('glim'), 'over')
    const { appears, dialog, isAt, find } = await visit(`${HOME}?tour=1`)
    await appears('cover.fact')

    await isAt(HOME)
    expect(dialog()).toBeNull()
    expect(find('tour.offer')).toBeNull()
  })

  it('test_a_tree_closed_in_another_tab_ends_it_and_shows_the_door', async () => {
    server.keeper = true
    const { press, says, appears, isOver, isAt, tour } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    server.unlocked = false
    otherTab.announce('glim')

    await appears('unlock.name')
    await isOver()
    expect(tour.isOn()).toBe(false)
    await isAt(HOME)
    expect(localStorage.getItem(tourStorageKey('glim'))).toBeNull()
  })

  it('test_a_tree_closed_here_ends_it', async () => {
    server.keeper = true
    const { press, says, appears, tour } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    await TestBed.inject(TreeGate).close()

    await appears('unlock.name')
    expect(tour.isOn()).toBe(false)
  })

  it('test_another_page_that_somebody_goes_to_ends_it', async () => {
    const { harness, press, says, isOver, isAt } = await visit()
    await press('tour.offer.see')
    await says(TITLES[0])
    await harness.navigateByUrl(`${HOME}/apellidos`)

    await isOver()
    await isAt(`${HOME}/apellidos`)
  })

  it('test_a_sheet_that_was_open_is_closed_when_it_starts', async () => {
    const { host, says, tour, store } = await visit()
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    const { CardSharing } = await import('../../core/sharing/card_sharing')
    TestBed.inject(CardSharing).open({} as never)
    void tour.start()
    await says(TITLES[0])

    expect(TestBed.inject(CardSharing).cards()).toEqual([])
    expect(host.querySelectorAll('dialog[open]')).toHaveLength(1)
  })

  it('test_a_popover_that_was_open_is_closed_and_the_focus_goes_to_the_first_step', async () => {
    leaveDesktop = asDesktop({ rail: 'wide' })
    const { press, find, host, title, says, isOver } = await visit()
    await press('moreOptions.open')
    await vi.waitFor(() => expect(host.querySelector('rt-popover [role="group"]')).not.toBeNull())
    await press('rail.tour')
    await says(TITLES[0])

    expect(host.querySelector('rt-popover [role="group"]')).toBeNull()
    expect(document.activeElement?.textContent?.trim()).toBe(title())
    await press('tour.skip')
    await isOver()
    await vi.waitFor(() => expect(document.activeElement).toBe(find('rail.tour')))
  })

  it('test_back_in_a_tour_that_took_the_place_of_a_screen_leads_to_the_first_page', async () => {
    const { tour, says, isOver, isAt, location, store } = await visit(`${HOME}/tu`)
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    await tour.start({ instead: true })
    await says(TITLES[0])
    location.back()

    await isOver()
    await isAt(HOME)
  })

  it('test_instead_of_the_screen_that_started_it_there_is_no_way_back_to_it', async () => {
    const { tour, says, press, isOver, isAt, location, store } = await visit(`${HOME}/tu`)
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    expect(await tour.start({ instead: true })).toBe(true)
    await says(TITLES[0])
    await press('tour.skip')

    await isOver()
    await isAt(HOME)
    location.back()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(location.path()).not.toContain('/tu')
  })

  it('test_two_presses_start_one_tour', async () => {
    const { tour, says, press, isOver, isAt, store } = await visit(`${HOME}/tu`)
    await vi.waitFor(() => expect(store.whoLooks()).toBe('you'))
    await Promise.all([tour.start(), tour.start()])
    await says(TITLES[0])
    await press('tour.skip')
    await isOver()
    await isAt(`${HOME}/tu`)
  })

  it('test_it_can_be_started_before_the_pages_are_there_and_waits_for_them', async () => {
    // Only whoever keeps the tree is asked on its own first page.
    server.keeper = true
    localStorage.clear()
    const { appears, dialog, tour, store, says, press, isAt, isOver } = await visit()
    await appears('who.notNow')
    expect(await tour.start({ instead: true })).toBe(true)
    expect(dialog()).toBeNull()
    store.chooseViewer('dad')

    await says(TITLES[0])
    await press('tour.skip')
    await isOver()
    await isAt(HOME)
  })

  it('test_a_tour_that_does_not_load_says_so_and_can_be_asked_for_again', async () => {
    const view = vi.fn<() => Promise<never>>().mockRejectedValue(new Error('offline'))
    const { press, appears, isAt, dialog, find, tour } = await visit(`${HOME}/tu`, view)
    await press('tour.row')

    expect(spokenText(await appears('tour.failed'))).toBe(es.tour.failed)
    await isAt(`${HOME}/tu`)
    expect(dialog()).toBeNull()
    expect(localStorage.getItem(tourStorageKey('glim'))).toBeNull()
    await press('tour.row')
    expect(view).toHaveBeenCalledTimes(2)

    expect(await tour.start({ instead: true })).toBe(false)
    await isAt(HOME)
    expect(find('tour.failed')).not.toBeNull()
  })

  describe('what it says', () => {
    interface Texts {
      [key: string]: string | Texts
    }
    const textsOf = (texts: Texts): string[] =>
      Object.values(texts).flatMap((one) => (typeof one === 'string' ? [one] : textsOf(one)))
    const FORBIDDEN =
      /(?<!\p{L})(?:frases?|contraseñas?|claves?|llaves?|secret\p{L}*|c[oó]digos?|passphrases?|passwords?|phrases?|keys?|codes?)(?!\p{L})/iu

    it('test_no_text_mentions_a_passphrase_a_password_or_a_key_nor_an_inbox', () => {
      for (const { tour } of [es, en]) {
        const texts = textsOf(tour as Texts)
        expect(texts.length).toBeGreaterThan(30)
        expect(texts.filter((text) => FORBIDDEN.test(text))).toEqual([])
        const { keeper, ...forAGuest } = tour.you
        expect(keeper).not.toBe('')
        const seen = textsOf({ ...tour, you: forAGuest } as Texts).join(' ')
        expect(seen).not.toMatch(/buz[oó]n|inbox|avisos?|notas?|notes?/i)
      }
    })

    it('test_every_sentence_is_short', () => {
      for (const { tour } of [es, en]) {
        for (const text of textsOf(tour as Texts)) expect(text.length, text).toBeLessThan(90)
      }
    })

    it.each([true, false])('test_only_the_keeper_hears_of_notes: keeper %s', async (keeper) => {
      server.keeper = keeper
      const { press, says, dialog } = await visit()
      await press('tour.offer.see')
      const heard: string[] = []
      for (const title of TITLES) {
        await says(title)
        heard.push(spokenText(dialog()))
        await press('tour.next')
      }

      expect(heard.join(' ').includes(es.tour.you.keeper)).toBe(keeper)
      if (!keeper) expect(heard.join(' ')).not.toMatch(/buz[oó]n|notas?/i)
    })
  })
})
