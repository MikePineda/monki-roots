import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { TreeData } from '@monkiroots/shared'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { installFakeCanvas, removeFakeCanvas } from '../../../testing/fake-canvas'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { i18nTesting } from '../../../testing/i18n-testing'
import { offered } from '../../../testing/more-options'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { SwUpdate } from '@angular/service-worker'
import { FakeSwUpdate } from '../../../testing/fake-sw-update'
import { openMoreOptions } from '../../../testing/more-options'
import { notAFirstVisit, sayNotNow } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { TreeTour } from '../tour/tree_tour'
import { NewBuild } from '../../core/app_update/new_build'
import { PAGE_RELOAD } from '../../core/app_update/page_reload'
import { CLOCK } from '../../core/clock'
import { OPENED_TREES_KEY } from '../../core/opened_trees/opened_trees'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TREE_LOCK_CHANNEL } from '../../core/tree/tree_lock_channel'
import { TreeStore } from '../../core/tree/tree.store'
import { foldName } from '../../domain/tree/folded_name'

/** The fictional family with a grandfather whose country is on the map. */
function bornSomewhere(): TreeData {
  const tree = fictionalFamily()
  const [{ lat, lng, ...place }] = tree.places
  tree.places.push({ ...place, id: 'P2', name: 'Quarzel, México', countryCode: 'MX', lat, lng })
  const grandpa = tree.persons.find(({ id }) => id === 'grandpa')!
  grandpa.birth = { year: 1920, formal: null, original: null, ...grandpa.birth, placeId: 'P2' }
  return tree
}

describe('TreeLayout', () => {
  let server: FakeTreeServer
  let cache: MemorySnapshotCache
  let now: number
  let tabs: FakeBrowserTabs
  let worker: FakeSwUpdate | null

  async function visit(url = '/t/glim', reload: () => void = vi.fn()) {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: SNAPSHOT_CACHE, useValue: cache },
        { provide: PAGE_RELOAD, useValue: reload },
        { provide: SwUpdate, useValue: worker },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
        { provide: CLOCK, useValue: () => new Date(now) },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(url)
    const find = <T extends HTMLElement>(selector: string) => host.querySelector<T>(selector)
    const id = (name: string) => find(`[data-testid="${name}"]`)
    const appears = (name: string) => vi.waitFor(() => expect(id(name), name).not.toBeNull())
    const field = () => find<HTMLInputElement>('[data-testid="unlock.passphrase"] input')!
    const submit = () => find<HTMLButtonElement>('[data-testid="unlock.submit"]')!
    const error = () => find('[data-testid="unlock.passphrase"] [aria-live]')!
    const enter = async (text: string) => {
      field().value = text
      field().dispatchEvent(new Event('input'))
      submit().click()
      await vi.waitFor(() => expect(submit()?.getAttribute('aria-busy') ?? null).toBeNull())
      await harness.fixture.whenStable()
    }
    return { harness, host, find, id, appears, field, submit, error, enter }
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    server = new FakeTreeServer()
    cache = new MemorySnapshotCache()
    tabs = new FakeBrowserTabs()
    worker = null
    now = Date.UTC(2026, 11, 23)
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_a_locked_tree_shows_the_unlock_screen', async () => {
    const { appears, find, field, submit, id } = await visit()
    await appears('unlock.name')

    expect(find('h1')?.textContent).toBe('Familia Glimworth')
    expect(field().type).toBe('password')
    expect(field().autocomplete).toBe('current-password')
    expect(field().labels?.[0].textContent?.trim()).toBe('Frase de la familia')
    expect(submit().textContent?.trim()).toBe('Entrar al árbol')
    expect(id('nav')).toBeNull()
    expect(id('cover.tree')).toBeNull()
  })

  it('test_the_address_for_an_assistant_is_shown_only_when_the_tree_takes_them', async () => {
    server.unlocked = true
    server.keeper = true
    // Among the advanced things of the page about whoever looks.
    const closed = await visit('/t/glim/tu')
    await closed.appears('you.close')
    expect(closed.id('assistant')).toBeNull()

    server.connectorUrl = 'https://trees.example.com/mcp'
    const open = await visit('/t/glim/tu')
    await open.appears('assistant')
    expect(open.id('assistant.address')!.textContent).toBe('https://trees.example.com/mcp')
  })

  it('test_without_an_update_the_page_says_this_copy_is_old', async () => {
    const reload = vi.fn()
    server.unlocked = true
    server.keeper = true
    const served = server.snapshot
    const newer = { ...served, v: 3 } as unknown as typeof served
    server.snapshot = newer
    const first = await visit('/t/glim', reload)
    await first.appears('tree.oldApp')

    expect(first.id('tree.oldApp')!.textContent).toContain('Esta app es más vieja que el árbol')
    expect(first.id('tree.failed')).toBeNull()
    const buttons = first.id('tree.oldApp')!.querySelectorAll('button')
    expect([...buttons].map((button) => button.textContent.trim())).toEqual(['Volver a cargar'])
    expect(reload).not.toHaveBeenCalled()
    buttons[0].click()
    expect(reload).toHaveBeenCalledTimes(1)

    // With a saved copy the tree stays, and the same is said over it.
    server.snapshot = served
    await (await visit()).appears('cover.tree')
    server.snapshot = newer
    const second = await visit('/t/glim', reload)
    await second.appears('tree.oldAppNotice')
    expect(second.id('cover.tree')).not.toBeNull()
    expect(second.id('cover.stale')).toBeNull()
    second.id('tree.oldAppNotice')!.querySelector('button')!.click()
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('test_a_page_starts_right_under_the_top_line_with_no_gap_for_what_is_empty', async () => {
    server.unlocked = true
    server.keeper = true
    const { appears, harness } = await visit('/t/glim')
    await appears('cover.tree')
    const page = harness.fixture.nativeElement as HTMLElement
    const outlet = page.querySelector('rt-app-frame router-outlet')!

    // The live region of the notice waits outside the page, at the foot of the window.
    const news = page.querySelector('app-new-build-notice')!
    expect(news.closest('[rtFrameNews]')).not.toBeNull()
    expect(news.closest('main')).toBeNull()
    expect(outlet.parentElement!.contains(news)).toBe(false)
    expect([...outlet.parentElement!.classList]).toContain('gap-0')
  })

  describe('a newer build', () => {
    async function inUse(reload = vi.fn()) {
      // What another test of this tab took or put aside.
      sessionStorage.clear()
      worker = new FakeSwUpdate()
      server.unlocked = true
      server.keeper = true
      const page = await visit('/t/glim', reload)
      TestBed.inject(NewBuild).watch()
      await page.appears('cover.tree')
      window.dispatchEvent(new Event('pointerdown'))
      return { ...page, reload, worker }
    }

    it('test_a_newer_build_is_told_in_a_popup_and_a_tap_takes_it', async () => {
      const { harness, id, reload, worker } = await inUse()
      // The place of the news is there before the news, or no screen reader tells them.
      const place = harness.fixture.nativeElement.querySelector('app-new-build-notice [aria-live]')
      expect([id('newBuild.notice'), place.textContent.trim()]).toEqual([null, ''])
      const focused = document.activeElement
      worker.ready('b')
      await harness.fixture.whenStable()

      expect(spokenText(id('newBuild.notice'))).toBe(
        'Hay una versión nueva de la app. Actualizar Ahora no'
      )
      expect(place.contains(id('newBuild.notice'))).toBe(true)
      expect(id('cover.tree')).not.toBeNull()
      expect(document.activeElement).toBe(focused)
      expect(reload).not.toHaveBeenCalled()
      id('newBuild.take')!.click()
      expect(reload).toHaveBeenCalledTimes(1)
    })

    it('test_put_aside_it_goes_and_only_a_later_build_brings_it_back', async () => {
      const { harness, id, reload, worker } = await inUse()
      worker.ready('b')
      await harness.fixture.whenStable()
      id('newBuild.notNow')!.click()
      await harness.fixture.whenStable()
      expect(id('newBuild.notice')).toBeNull()
      expect(reload).not.toHaveBeenCalled()

      worker.ready('c')
      await harness.fixture.whenStable()
      expect(id('newBuild.notice')).not.toBeNull()
    })

    it('test_it_waits_until_the_tour_is_over', async () => {
      const { harness, id, worker } = await inUse()
      const tour = TestBed.inject(TreeTour)
      expect(await tour.start()).toBe(true)
      worker.ready('b')
      await harness.fixture.whenStable()
      expect(id('newBuild.notice')).toBeNull()

      tour.finish()
      await harness.fixture.whenStable()
      expect(id('newBuild.notice')).not.toBeNull()
    })

    it('test_a_broken_copy_offers_to_load_it_again', async () => {
      const { harness, id, reload, worker } = await inUse()
      worker.breakDown()
      await harness.fixture.whenStable()

      expect(spokenText(id('newBuild.notice'))).toBe(
        'A esta copia de la app le faltan partes. Vuelve a cargarla para seguir. Volver a cargar'
      )
      expect(id('newBuild.notNow')).toBeNull()
      id('newBuild.take')!.click()
      expect(reload).toHaveBeenCalledTimes(1)
    })
  })

  it('test_a_wrong_passphrase_says_so_and_keeps_the_field', async () => {
    const { appears, enter, field, error } = await visit()
    await appears('unlock.name')
    await enter('pan duro')

    expect(error().textContent).toContain('Esa no es la frase.')
    expect(error().querySelector('svg')).not.toBeNull()
    expect(field().value).toBe('pan duro')
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(field())
  })

  it('test_too_many_attempts_shows_the_wait_and_disables_the_button', async () => {
    const { harness, appears, enter, submit, field, error } = await visit()
    await appears('unlock.name')
    server.retryAfter = 48
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await enter('pan duro')

    expect(error().textContent).toContain('Espera 48 segundos')
    expect(submit().disabled).toBe(true)
    expect(submit().textContent?.trim()).toBe('Podrás entrar en 48 segundos')

    now += 47_000
    vi.advanceTimersByTime(1000)
    await harness.fixture.whenStable()
    expect(submit().textContent?.trim()).toBe('Podrás entrar en 1 segundo')
    // Read aloud once, not every second.
    expect(error().textContent).toContain('Espera 48 segundos')

    now += 1000
    vi.advanceTimersByTime(1000)
    await harness.fixture.whenStable()
    expect(submit().disabled).toBe(false)
    expect(error().textContent?.trim()).toBe('')
    expect(document.activeElement).toBe(field())
  })

  it('test_a_long_wait_is_told_in_minutes', async () => {
    const { appears, enter, submit } = await visit()
    await appears('unlock.name')
    server.retryAfter = 601
    await enter('pan duro')

    expect(submit().textContent?.trim()).toBe('Podrás entrar en 11 minutos')
  })

  it('test_no_connection_does_not_blame_the_passphrase', async () => {
    const { appears, enter, field, error, submit } = await visit()
    await appears('unlock.name')
    server.online = false
    await enter(PASSPHRASE)

    expect(error().textContent).toContain('No hay conexión.')
    expect(field().hasAttribute('aria-invalid')).toBe(false)
    expect(submit().disabled).toBe(false)
  })

  it('test_an_empty_passphrase_is_not_sent', async () => {
    const { appears, enter, field } = await visit()
    await appears('unlock.name')
    await enter('')

    expect(server.requests.filter((request) => request.startsWith('POST'))).toEqual([])
    expect(document.activeElement).toBe(field())
  })

  it('test_the_passphrase_is_never_stored_or_logged', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined)
    )
    const stored = vi.spyOn(Storage.prototype, 'setItem')
    const { host, appears, enter, find } = await visit()
    await appears('unlock.name')
    const form = find<HTMLFormElement>('form')!
    expect(form.method).toBe('post')
    expect(form.querySelector('[name]')).toBeNull()

    await enter('pan duro')
    await enter(PASSPHRASE)
    await sayNotNow(host)
    await appears('cover.tree')

    const traces = JSON.stringify([
      ...logs.map((log) => log.mock.calls),
      stored.mock.calls,
      { ...localStorage },
      { ...sessionStorage },
      [...cache.entries],
      document.cookie,
      TestBed.inject(Router).url,
      history.state,
      server.requests,
      document.body.innerHTML,
    ])
    for (const secret of ['pan duro', PASSPHRASE]) {
      expect(traces).not.toContain(secret)
      expect(traces).not.toContain(encodeURIComponent(secret))
    }
  })

  it('test_unlocking_shows_the_cover_without_a_reload', async () => {
    const { host, appears, enter, id } = await visit()
    await appears('unlock.name')
    const before = host.firstElementChild
    await enter(PASSPHRASE)
    await sayNotNow(host)
    await appears('cover.ancestors')

    expect(id('unlock.name')).toBeNull()
    expect(host.firstElementChild).toBe(before)
    expect(TestBed.inject(Router).url).toBe('/t/glim')
  })

  describe('with a card open', () => {
    beforeEach(() => void installFakeCanvas())
    afterEach(() => removeFakeCanvas())

    async function openCard() {
      server.unlocked = true
      server.keeper = true
      const page = await visit()
      await vi.waitFor(() => expect(offered(page.host, 'share.open')).not.toBeNull())
      page.id('share.open')!.click()
      await page.harness.fixture.whenStable()
      const sheetIsOpen = () => page.find('[data-testid="share"] dialog')?.hasAttribute('open')
      const card = TestBed.inject(CardSharing).card
      expect(sheetIsOpen()).toBe(true)
      expect(card()).not.toBeNull()
      return { ...page, card, sheetIsOpen, store: TestBed.inject(TreeStore) }
    }

    it('test_an_open_card_does_not_outlive_the_data_it_was_made_from', async () => {
      const { harness, card, sheetIsOpen, store } = await openCard()
      // Asked again without a change, nothing closes.
      await store.open('glim')
      await harness.fixture.whenStable()
      expect(sheetIsOpen()).toBe(true)

      server.snapshotVersion = 2
      server.snapshot = fictionalSnapshot(bornSomewhere(), '2026-02-02T00:00:00Z')
      await store.open('glim')
      await harness.fixture.whenStable()
      expect(card()).toBeNull()
      expect(sheetIsOpen()).toBe(false)
    })

    it('test_an_open_card_does_not_outlive_its_viewer', async () => {
      const { harness, card, sheetIsOpen, store } = await openCard()
      expect(store.chooseViewer('dad')).toBe(true)
      await harness.fixture.whenStable()

      expect(card()).toBeNull()
      expect(sheetIsOpen()).toBe(false)
    })

    it('test_a_tree_closed_in_another_tab_takes_the_open_card_with_it', async () => {
      const { appears, card, find } = await openCard()
      tabs.newTab().announce('glim')
      await appears('unlock.name')

      expect(card()).toBeNull()
      expect(find('dialog')).toBeNull()
    })
  })

  it('test_an_unknown_tree_says_it_was_not_found', async () => {
    server.exists = false
    const { host, appears, field } = await visit()
    await appears('tree.notFound')

    expect(host.textContent).toContain('No encontramos ese árbol')
    expect(host.textContent).not.toContain('glim')
    expect(field()).toBeNull()
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/')
  })

  it.each([
    ['offline', () => (server.online = false)],
    ['empty', () => ((server.unlocked = server.keeper = true), (server.snapshotVersion = null))],
  ])('test_a_tree_that_cannot_be_shown_offers_another_try: %s', async (state, arrange) => {
    arrange()
    const { host, appears, id } = await visit()
    await appears(`tree.${state}`)

    server.online = true
    server.unlocked = true
    server.keeper = true
    server.snapshotVersion = 1
    id(`tree.${state}`)!.querySelector('button')!.click()

    // A tree with nothing to show forgot who looked at it, as a locked one does.
    if (state === 'empty') await sayNotNow(host)
    await appears('cover.tree')
  })

  it.each([
    // The bar of a phone has the names alone; the rail says the question each one answers.
    ['nav', ['Inicio', 'Mi gente', 'Lugares', 'Tiempo', 'Apellidos']],
    [
      'rail',
      [
        ...['Inicio Tu familia de un vistazo', 'Mi gente Quiénes son'],
        ...['Lugares De dónde venimos', 'Tiempo Hasta dónde llegamos', 'Apellidos Cuáles llevamos'],
      ],
    ],
  ])(
    'test_the_navigation_shows_the_five_destinations_and_nothing_else: %s',
    async (navigation, names) => {
      server.unlocked = true
      server.keeper = true
      const { appears, id } = await visit()
      await appears(navigation)
      const items = [...id(navigation)!.querySelectorAll<HTMLElement>('nav a, nav button')]
      // Outside its landmark the rail has the tour at its foot; the bar of a phone has nothing.
      const beside = [...id(navigation)!.querySelectorAll('a, button')].filter(
        (control) => control.closest('nav') === null
      )

      expect(beside.map((control) => control.getAttribute('data-testid'))).toEqual(
        navigation === 'rail' ? ['rail.tour'] : []
      )
      expect(items.map((item) => spokenText(item))).toEqual(names)
      expect(items.map((item) => item.getAttribute('href'))).toEqual([
        ...['/t/glim', '/t/glim/mi-gente', '/t/glim/lugares'],
        ...['/t/glim/tiempo', '/t/glim/apellidos'],
      ])
      expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([
        ...['page', null, null, null, null],
      ])
    }
  )

  it.each(['nav', 'rail'])(
    'test_the_navigation_marks_the_destination_of_the_page_on_screen: %s',
    async (navigation) => {
      server.unlocked = true
      server.keeper = true
      const { harness, appears, id } = await visit()
      await appears(navigation)
      const [home, , , time] = id(navigation)!.querySelectorAll('a')

      await harness.navigateByUrl('/t/glim/tiempo/la-linea?grandparent=1')
      await appears('thread.line')

      // The thread is one of the modes of "Tiempo".
      expect(time.getAttribute('aria-current')).toBe('page')
      expect(home.getAttribute('aria-current')).toBeNull()
      expect(id('modes.thread')!.getAttribute('aria-selected')).toBe('true')
    }
  )

  it('test_the_pages_of_a_tree_have_one_main_part_a_way_to_skip_to_it_and_one_title', async () => {
    server.unlocked = true
    server.keeper = true
    const { appears, host } = await visit('/t/glim/tiempo/la-linea')
    await appears('thread.line')

    expect(host.querySelectorAll('main')).toHaveLength(1)
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    expect(host.querySelector('main h1')?.textContent).toBe('El hilo más largo')
    // The first stop of the keyboard, before the navigation.
    const skip = host.querySelector('rt-app-frame button')
    expect(skip?.textContent?.trim()).toBe('Saltar al contenido')
    // In the order of the eye: the rail, the top line, the page, the bar of a phone.
    expect(
      [...host.querySelectorAll('[data-region]')].map((region) =>
        region.getAttribute('data-region')
      )
    ).toEqual(['rail', 'top-line', 'content', 'nav'])
  })

  it('test_a_page_not_yet_drawn_for_a_desktop_keeps_one_column_there_and_the_one_about_you_takes_the_width', async () => {
    server.unlocked = true
    server.keeper = true
    const { appears, host, harness } = await visit('/t/glim/datos')
    await appears('facts.card')
    const column = () => host.querySelector('[data-region="content"]')!.hasAttribute('data-column')
    expect(column()).toBe(true)

    await harness.navigateByUrl('/t/glim/tu')
    await appears('you.who')
    expect(column()).toBe(false)

    // Two columns: the first page was drawn for that width too.
    await harness.navigateByUrl('/t/glim')
    await appears('cover.tree')
    expect(column()).toBe(false)

    await harness.navigateByUrl('/t/glim/datos')
    await appears('facts.card')
    expect(column()).toBe(true)
  })

  it('test_a_link_to_a_line_waits_for_the_passphrase_and_then_shows_it', async () => {
    const { host, appears, enter, find } = await visit(
      '/t/glim/thread?grandparent=3&ranking=documented'
    )
    await appears('unlock.name')
    await enter(PASSPHRASE)
    await sayNotNow(host)
    await appears('thread.line')

    expect(TestBed.inject(Router).url).toBe(
      '/t/glim/tiempo/la-linea?grandparent=3&ranking=documented'
    )
    const grandparent = find('[data-testid="thread.grandparent.mothersFather"]')
    expect(grandparent?.getAttribute('aria-pressed')).toBe('true')
  })

  describe('the viewer', () => {
    const number = (door: HTMLElement | null) =>
      door?.querySelector('[data-part="value"]')?.textContent?.trim()
    const shows = spokenText
    const search = (host: HTMLElement, text: string) => {
      const field = host.querySelector<HTMLInputElement>('[data-testid="search.field"] input')!
      field.value = text
      field.dispatchEvent(new Event('input'))
    }

    it('test_choosing_a_viewer_recalculates_every_view', async () => {
      server.unlocked = true
      server.keeper = true
      const { harness, appears, id, host } = await visit('/t/glim')
      await appears('cover.ancestors')
      const ancestors = number(id('cover.ancestors'))
      const faces = () =>
        [...host.querySelectorAll('[data-testid="cover.album"] a')].map((one) =>
          one.getAttribute('href')
        )
      // The faces come with the names of the relatives, a moment after the figures.
      await vi.waitFor(() => expect(faces()).toContain('/t/glim/persona/dad'))
      const album = faces()
      await harness.navigateByUrl('/t/glim/persona/dad')
      await appears('person.seeAs')
      id('person.seeAs')!.click()

      await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/t/glim'))
      await appears('cover.ancestors')
      expect(number(id('cover.ancestors'))).not.toBe(ancestors)
      await vi.waitFor(() => expect(faces()).not.toEqual([]))
      expect(faces()).not.toEqual(album)
      await harness.navigateByUrl('/t/glim/tiempo/la-linea')
      await appears('thread.person')
      expect(shows(id('thread.person'))).toContain('Krellan')
      await harness.navigateByUrl('/t/glim/persona/grandpa')
      await appears('person.header')
      expect(shows(id('person.header'))).toContain('Es tu padre.')
      await harness.navigateByUrl('/t/glim/buscar')
      await appears('search.field')
      search(host, 'zelpha')
      await vi.waitFor(() => expect(shows(id('people.person'))).toContain('tu hija'))

      // Kept on this device, for this tree.
      const later = await visit('/t/glim')
      await later.appears('cover.ancestors')
      expect(number(later.id('cover.ancestors'))).not.toBe(ancestors)
    })

    it('test_the_top_line_offers_the_way_back_to_yourself_while_the_tree_is_seen_as_another', async () => {
      server.unlocked = true
      server.keeper = true
      const { harness, appears, id, host } = await visit('/t/glim')
      await appears('cover.ancestors')
      const ancestors = number(id('cover.ancestors'))
      expect(id('topLine.strip')).toBeNull()
      const title = () => host.querySelector('h1')?.textContent
      expect(title()).toBe(server.snapshot.treeName)

      TestBed.inject(TreeStore).lookAs('dad')
      await appears('topLine.strip')
      expect(shows(id('topLine.strip'))).toBe('Ves lo que vería Krellan Volver a ti')
      expect(shows(id('topLine.who'))).toContain(
        'Estás viendo el árbol como lo vería Krellan Glimworth Volver a ti'
      )
      await vi.waitFor(() => expect(number(id('cover.ancestors'))).not.toBe(ancestors))
      expect(title()).toBe('La familia de Krellan')

      id('topLine.back')!.click()
      await harness.fixture.whenStable()
      await vi.waitFor(() => expect(number(id('cover.ancestors'))).toBe(ancestors))
      expect(id('topLine.strip')).toBeNull()
    })

    it('test_whoever_said_who_they_are_never_reads_that_they_see_the_tree_as_themself', async () => {
      server.unlocked = true
      server.keeper = true
      const { appears, id } = await visit('/t/glim')
      await appears('cover.ancestors')

      TestBed.inject(TreeStore).chooseViewer('dad')
      await vi.waitFor(() =>
        expect(shows(id('topLine.who'))).toContain('Tú eres Krellan Glimworth')
      )
      // The letters of the face are for the eye: a reader hears the two lines.
      expect(shows(id('topLine.you'))).toBe('KG Tú Krellan')
      expect([id('topLine.strip'), id('topLine.act')]).toEqual([null, null])
    })

    it('test_no_address_carries_typed_text_or_names', async () => {
      server.unlocked = true
      server.keeper = true
      server.snapshot = fictionalSnapshot(bornSomewhere())
      const { harness, host, appears, id } = await visit()
      const location = TestBed.inject(Location)
      const addresses: string[] = []
      const writes = [vi.spyOn(location, 'go'), vi.spyOn(location, 'replaceState')]
      const look = () => {
        addresses.push(TestBed.inject(Router).url, location.path(true))
        for (const link of host.querySelectorAll('a')) addresses.push(link.getAttribute('href')!)
      }
      await appears('cover.fact')
      look()
      await harness.navigateByUrl('/t/glim/tiempo/la-linea')
      await appears('thread.line')
      openMoreOptions(host)
      await harness.fixture.whenStable()
      id('thread.ranking.documented')!.click()
      await harness.fixture.whenStable()
      look()
      for (const [page, result, count] of [
        ['buscar', 'people.person', '1 persona con «quimbo»'],
        ['quien-soy', 'who.person', '1 persona'],
      ]) {
        await harness.navigateByUrl(`/t/glim/${page}`)
        await appears('search.field')
        search(host, 'quimbo')
        await vi.waitFor(() => expect(shows(id('search.count'))).toBe(count))
        await appears(result)
        await vi.waitFor(() => expect(JSON.stringify(location.getState())).toContain('quimbo'))
        look()
      }
      await harness.navigateByUrl('/t/glim/apellidos')
      await appears('surnames.inOrder')
      id('surnames.level.16')!.click()
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toContain('count=16'))
      look()
      await harness.navigateByUrl('/t/glim/apellidos/mas-comunes')
      await appears('surnames.ranked')
      const typed = id('surnames.field')!.querySelector('input')!
      typed.value = 'vexlan'
      typed.dispatchEvent(new Event('input'))
      await vi.waitFor(() => expect(shows(id('surnames.found'))).toContain('1 apellido'))
      await vi.waitFor(() =>
        expect(host.querySelectorAll('[data-testid="surnames.ranked"]')).toHaveLength(1)
      )
      id('surnames.ranked')!.click()
      await appears('surnames.carrier')
      await vi.waitFor(() => expect(JSON.stringify(location.getState())).toContain('vexlantis'))
      look()
      await harness.navigateByUrl('/t/glim/persona/founder')
      await appears('person.through')
      host.querySelectorAll<HTMLElement>('[data-testid="person.through"]')[1].click()
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toContain('?path=2'))
      look()
      await harness.navigateByUrl('/t/glim/mi-gente/abanico?colour=country')
      await appears('fan.chart')
      host
        .querySelector('[data-position="4"]')!
        .dispatchEvent(new Event('click', { bubbles: true }))
      await appears('fan.peek.centre')
      look()
      id('fan.peek.centre')!.click()
      await appears('fan.centre')
      look()
      openMoreOptions(host)
      await appears('fan.view.table')
      id('fan.view.table')!.click()
      await appears('fan.table')
      look()
      await harness.navigateByUrl('/t/glim/datos')
      await appears('facts.card')
      look()
      await harness.navigateByUrl('/t/glim/tiempo/donde-se-corta')
      await appears('lineEnds.halfOpen')
      look()
      id('lineEnds.filter.3')!.click()
      await vi.waitFor(() =>
        expect(TestBed.inject(Router).url).toBe('/t/glim/tiempo/donde-se-corta?grandparent=3')
      )
      look()
      await harness.navigateByUrl('/t/glim/tiempo/quien-vivia?year=1890')
      await appears('timeline.line')
      id('timeline.grandparent.mothersFather')!.click()
      await vi.waitFor(() =>
        expect(TestBed.inject(Router).url).toBe(
          '/t/glim/tiempo/quien-vivia?year=1890&grandparent=3'
        )
      )
      look()
      await harness.navigateByUrl('/t/glim/lugares/mapa?century=20')
      await appears('map.country')
      id('map.country')!.click()
      await appears('map.births')
      look()
      await harness.navigateByUrl('/t/glim/mi-gente/cielo')
      await appears('sky.stars')
      host
        .querySelector('[data-star-stage]')!
        .dispatchEvent(new MouseEvent('click', { clientX: 195, clientY: 195, bubbles: true }))
      await appears('sky.peek')
      look()
      openMoreOptions(host)
      await appears('sky.view.table')
      id('sky.view.table')!.click()
      await appears('sky.group')
      host.querySelectorAll<HTMLElement>('[data-testid="sky.group"]')[1].click()
      await appears('sky.row')
      look()
      await harness.navigateByUrl('/t/glim/lugares/viaje?step=2&grandparent=1&river=size')
      await appears('journey.country')
      id('journey.country')!.click()
      await appears('journey.person')
      id('journey.follow')!.click()
      await appears('journey.clear.follow')
      await harness.navigateByUrl('/t/glim/mi-gente/arbol?gen=3')
      await appears('familyTree.chart')
      await vi.waitFor(() => expect(host.querySelector('[data-mark="8+"]')).not.toBeNull())
      host.querySelector<HTMLElement>('[data-mark="8+"]')!.click()
      // The first tap came nearer.
      await vi.waitFor(() => expect(host.querySelector('button[data-mark="8+"]')).not.toBeNull())
      host.querySelector<HTMLElement>('[data-mark="8+"]')!.click()
      await vi.waitFor(() => expect(TestBed.inject(Router).url).toContain('open='))
      look()
      host.querySelector<HTMLElement>('[data-mark="4"]')!.click()
      await appears('familyTree.focus')
      openMoreOptions(host)
      await appears('familyTree.view.table')
      id('familyTree.view.table')!.click()
      await appears('familyTree.table')
      look()
      addresses.push(
        ...writes.flatMap(({ mock }) => mock.calls.map(([path, query]) => `${path}?${query ?? ''}`))
      )

      const { persons, places } = bornSomewhere()
      const words = [
        ...persons.flatMap(({ givenName, surname }) => [givenName, surname]),
        ...places.map(({ name }) => name),
      ]
        .flatMap((text) => foldName(text).split(' '))
        .filter((word) => word !== '')
      expect(words).toContain('quimbo')
      const seen = foldName(decodeURIComponent([...new Set(addresses)].join(' ')))
      expect(seen).toContain('persona founder path 2')
      expect(seen).toContain('mi gente abanico grandpa colour country')
      expect(seen).toContain('tiempo donde se corta grandparent 3')
      expect(seen).toContain('tiempo quien vivia year 1890 grandparent 3')
      expect(seen).toContain('apellidos count 16')
      expect(seen).toContain('mi gente cielo look table open 1')
      expect(seen).toMatch(
        /lugares viaje step 2 grandparent 1 river size country [a-z]{2} follow [a-z]{2} from 2/
      )
      expect(seen).toContain('mi gente arbol gen 3 focus grandpa look table')
      expect(seen).toMatch(/lugares mapa century 20 country [a-z]{2}/)
      expect(words.filter((word) => seen.includes(word))).toEqual([])
    })

    it('test_the_tab_title_never_names_a_person', async () => {
      server.unlocked = true
      server.keeper = true
      server.snapshot = fictionalSnapshot(bornSomewhere())
      document.title = 'monki-roots'
      const { harness, host, appears } = await visit('/t/glim/persona/dad')
      await appears('person.header')
      const titles = [document.title]
      for (const [address, seen] of [
        ['', 'cover.tree'],
        ['/tiempo/la-linea', 'thread.line'],
        ['/mi-gente/abanico/dad?place=2', 'fan.panel'],
        ['/buscar', 'search.field'],
        ['/quien-soy', 'who.person'],
        ['/datos', 'facts.card'],
        ['/tiempo/donde-se-corta?grandparent=1', 'lineEnds.ends'],
        ['/tiempo/quien-vivia?year=1890', 'timeline.line'],
        ['/lugares/mapa?country=MX', 'map.births'],
        ['/apellidos?count=16', 'surnames.orderSummary'],
        ['/mi-gente/cielo', 'sky.stars'],
        ['/lugares/viaje?step=2&country=MX', 'journey.sentence'],
        ['/mi-gente/arbol?focus=dad', 'familyTree.chart'],
      ]) {
        await harness.navigateByUrl(`/t/glim${address}`)
        await appears(seen)
        if (seen === 'search.field') {
          search(host, 'krellan')
          await appears('people.person')
        }
        await harness.fixture.whenStable()
        titles.push(document.title)
      }

      expect(titles).toEqual(
        [
          'Persona',
          'Inicio',
          'El hilo más largo',
          'Abanico',
          'Buscar',
          '¿Quién soy?',
          'Datos curiosos',
          'Dónde se corta',
          'Línea del tiempo',
          'Mapa de orígenes',
          'Apellidos',
          'Carta celeste',
          'El viaje',
          'El árbol',
        ].map((view) => `${view} · Familia Glimworth`)
      )
      await harness.navigateByUrl('/')
      expect(document.title).toBe('monki-roots')
    })
  })

  it.each([
    ['/t/glim/person/dad', '/t/glim/persona/dad'],
    ['/t/glim/fan?colour=century', '/t/glim/mi-gente/abanico?colour=century'],
    ['/t/glim/fan/dad', '/t/glim/mi-gente/abanico/dad'],
    ['/t/glim/search', '/t/glim/buscar'],
    ['/t/glim/who-am-i', '/t/glim/quien-soy'],
    ['/t/glim/facts', '/t/glim/datos'],
    ['/t/glim/line-ends?grandparent=2', '/t/glim/tiempo/donde-se-corta?grandparent=2'],
    ['/t/glim/timeline?year=1650', '/t/glim/tiempo/quien-vivia?year=1650'],
    ['/t/glim/map?century=11&country=FR', '/t/glim/lugares/mapa?century=11&country=FR'],
    ['/t/glim/surnames?count=16', '/t/glim/apellidos?count=16'],
    ['/t/glim/star-chart?look=table', '/t/glim/mi-gente/cielo?look=table'],
    ['/t/glim/journey?step=3', '/t/glim/lugares/viaje?step=3'],
    ['/t/glim/tree?gen=2', '/t/glim/mi-gente/arbol?gen=2'],
  ])('test_the_english_address_leads_to_the_same_page: %s', async (english, spanish) => {
    await visit(english)

    expect(TestBed.inject(Router).url).toBe(spanish)
  })

  describe('the page about whoever looks', () => {
    async function openYou() {
      server.unlocked = true
      server.keeper = true
      const page = await visit('/t/glim/tu')
      await page.appears('you.close')
      return page
    }

    it('test_the_page_offers_the_language_and_the_theme', async () => {
      const { harness, id, find } = await openYou()
      expect(find('h1')?.textContent).toBe('Tú y este árbol')
      id('you.language.en')!.click()
      id('you.theme.dark')!.click()
      await harness.fixture.whenStable()

      expect(id('you.close')?.textContent?.trim()).toBe('Close this tree')
      expect(document.documentElement.dataset['theme']).toBe('dark')
    })

    it('test_the_page_says_who_looks_and_leads_to_who_am_i', async () => {
      const { harness, appears, id, find } = await openYou()
      await appears('who.change')
      expect(spokenText(id('you.who'))).toContain(
        'Solo miras. El árbol se dibuja desde Zelpha Glimworth'
      )
      const change = id('who.change')!
      expect(change.textContent?.trim()).toBe('Cambiar')
      change.click()
      await appears('you.sheet.again')
      expect(find<HTMLDialogElement>('dialog[open]')).not.toBeNull()
      id('you.sheet.again')!.click()
      await appears('who.person')
      await harness.fixture.whenStable()

      expect(TestBed.inject(Router).url).toBe('/t/glim/quien-soy')
      expect(find('dialog')?.hasAttribute('open') ?? false).toBe(false)
    })

    it('test_the_top_line_leads_to_the_page_and_says_while_it_is_open', async () => {
      server.unlocked = true
      server.keeper = true
      const { harness, appears, id } = await visit()
      await appears('cover.ancestors')
      const [chip, settings] = [id('topLine.you')!, id('topLine.settings')!]
      expect([chip, settings].map((link) => link.getAttribute('href'))).toEqual([
        ...['/t/glim/tu', '/t/glim/tu'],
      ])
      expect(chip.getAttribute('aria-current')).toBeNull()

      await harness.navigateByUrl('/t/glim/tu')
      await appears('you.close')
      expect([chip, settings].map((link) => link.getAttribute('aria-current'))).toEqual([
        ...['page', 'page'],
      ])
    })

    it.each([
      ['people', 'fan', 'fan.known', '/t/glim/mi-gente/abanico'],
      ['people', 'familyTree', 'familyTree.chart', '/t/glim/mi-gente/arbol'],
      ['people', 'sky', 'sky.stars', '/t/glim/mi-gente/cielo'],
      ['people', 'list', 'fan.table', '/t/glim/mi-gente/lista'],
      ['places', 'map', 'map.count', '/t/glim/lugares/mapa'],
      ['places', 'journey', 'journey.sentence', '/t/glim/lugares/viaje'],
      ['places', 'countries', 'map.table', '/t/glim/lugares/paises'],
      ['time', 'thread', 'thread.line', '/t/glim/tiempo/la-linea'],
      ['time', 'lineEnds', 'lineEnds.generations', '/t/glim/tiempo/donde-se-corta'],
      ['time', 'timeline', 'timeline.count', '/t/glim/tiempo/quien-vivia'],
      ['surnames', null, 'surnames.orderSummary', '/t/glim/apellidos'],
    ])(
      'test_the_navigation_and_the_tabs_lead_to_every_view: %s, %s',
      async (destination, mode, seen, address) => {
        server.unlocked = true
        server.keeper = true
        const { harness, appears, id } = await visit()
        await appears('cover.ancestors')
        id(`nav.${destination}`)!.click()
        if (mode !== null) {
          await appears(`modes.${mode}`)
          id(`modes.${mode}`)!.click()
        }
        await appears(seen)
        await harness.fixture.whenStable()

        expect(TestBed.inject(Router).url).toBe(address)
        if (mode !== null) expect(id(`modes.${mode}`)!.getAttribute('aria-selected')).toBe('true')
        expect(id(`nav.${destination}`)!.getAttribute('aria-current')).toBe('page')
      }
    )

    it('test_the_facts_are_reached_from_the_first_page', async () => {
      server.unlocked = true
      server.keeper = true
      const { harness, appears, id } = await visit()
      await appears('cover.allFacts')
      id('cover.allFacts')!.click()
      await appears('facts.card')
      await harness.fixture.whenStable()

      expect(TestBed.inject(Router).url).toBe('/t/glim/datos')
    })

    it('test_closing_the_tree_returns_to_the_unlock_screen', async () => {
      const { appears, id, find, field } = await openYou()
      expect(localStorage.getItem(OPENED_TREES_KEY)).not.toBeNull()
      id('you.close')!.click()
      await appears('unlock.name')

      expect(server.unlocked).toBe(false)
      expect(find('dialog')).toBeNull()
      expect(field().value).toBe('')
      expect(cache.entries.size).toBe(0)
      expect(localStorage.getItem(OPENED_TREES_KEY)).toBeNull()
    })

    it('test_a_tree_closed_and_unlocked_again_starts_at_its_first_page_with_nothing_open', async () => {
      const { harness, host, appears, enter, id, find } = await openYou()
      // As in a browser, the saved copy goes after the screen has changed. The delete waits
      // for the test to say so: a poll of its own could outlive the test and fail after it.
      let sayScreenChanged: () => void = () => undefined
      const screenChanged = new Promise<void>((resolve) => (sayScreenChanged = resolve))
      const remove = cache.delete.bind(cache)
      vi.spyOn(cache, 'delete').mockImplementationOnce(async (slug) => {
        await screenChanged
        await remove(slug)
      })
      id('you.close')!.click()
      await appears('unlock.name')
      sayScreenChanged()
      await enter(PASSPHRASE)
      await sayNotNow(host)
      await appears('cover.ancestors')
      await harness.fixture.whenStable()

      // Whoever opens it next is not left on the page of the one who closed it.
      expect(TestBed.inject(Router).url).toBe('/t/glim')
      expect(find('dialog')?.hasAttribute('open') ?? false).toBe(false)
      expect(id('you.close')).toBeNull()
    })

    it('test_a_tree_that_could_not_be_closed_says_so', async () => {
      const { id, find } = await openYou()
      server.online = false
      id('you.close')!.click()

      await vi.waitFor(() =>
        expect(find('[data-testid="you.advanced"] [aria-live]')?.textContent).toContain(
          'el árbol sigue abierto'
        )
      )
      // Still open: its pages and its navigation are there, and the door is not.
      expect([id('nav') !== null, id('you.close') !== null, id('unlock.name')]).toEqual([
        ...[true, true, null],
      ])
    })
  })
})
