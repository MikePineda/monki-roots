import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideRouter, Router, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { openMoreOptions } from '../../../testing/more-options'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit, rememberViewer } from '../../../testing/who-is-asked'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import type { TreeQueryKind } from '../../core/tree/tree_queries'
import { TreeStore } from '../../core/tree/tree.store'
import { MOST_GROWN_PLACES } from '../../domain/family_tree/tree_growth'
import { rememberedDescendant } from '../../domain/tree/remembered_viewer'
import { WorkerTreeEngine } from '../../core/tree/worker_tree_engine'
import type { TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'

const HOME = '/t/glim/mi-gente/arbol'

/** One father after another. */
function longLine(generations: number): TreeData {
  return smallTree(
    Object.fromEntries(
      Array.from({ length: generations }, (_, at) => [
        at === 0 ? 'root' : `p${at}`,
        { father: `p${at + 1}`, givenName: `Vexlo${at}` },
      ])
    )
  )
}

describe('FamilyTreePage', () => {
  let server: FakeTreeServer

  async function render(tree: TreeData = fictionalFamily(), address = '') {
    server.snapshot = fictionalSnapshot(tree)
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(
          appRoutes(false).map((route) =>
            route.path === 't/:slug' ? { ...route, loadComponent: undefined } : route
          ),
          withComponentInputBinding()
        ),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    const harness = await RouterTestingHarness.create()
    TestBed.inject(Router).setUpLocationChangeListener()
    const host = harness.fixture.nativeElement as HTMLElement
    await harness.navigateByUrl(HOME + address)
    const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
    const find = (id: string) => all(`familyTree.${id}`).at(0) ?? null
    const settle = () => harness.fixture.whenStable()
    const card = (id: string) => host.querySelector<HTMLElement>(`[data-mark="${id}"]`)
    const page = {
      ...{ store, host, find, settle, card },
      rows: () => all('familyTree.row'),
      text: (id: string) => spokenText(find(id)),
      label: (id: string) =>
        card(id)?.getAttribute('aria-label') ??
        spokenText(card(id)?.querySelector('.sr-only') ?? null),
      url: () => TestBed.inject(Router).url,
      press: async (element: HTMLElement | null) => {
        element!.click()
        await settle()
      },
      /** From afar nobody has a name, and the first tap comes nearer. */
      choose: async (id: string) => {
        if (card(id)!.tagName !== 'BUTTON') await page.press(card(id))
        await page.press(card(id))
      },
      /** What a phone has behind "Más opciones". */
      option: async (id: string) => {
        openMoreOptions(host)
        await settle()
        await page.press(find(id))
      },
      chart: () =>
        harness.fixture.debugElement.query(By.directive(RtFamilyTreeComponent))
          .componentInstance as RtFamilyTreeComponent,
      drawing: () => page.chart().drawing(),
      /** As a tap on that card, wherever it is. */
      tapOn: (mark: TreeMark) => page.chart().choose.emit(mark),
      window: () => find('chart')!.getAttribute('data-window'),
      back: async () => {
        TestBed.inject(Location).back()
        await settle()
      },
      focusIs: (name: string) => vi.waitFor(() => expect(page.label('1')).toContain(name)),
    }
    await vi.waitFor(() => {
      const shown = ['chart', 'empty', 'failed', 'unknown'].some(
        (id) => find(id) ?? host.querySelector(`[data-testid^="familyTree.${id}"]`)
      )
      if (!shown) throw new Error('still loading')
    })
    await settle()
    return page
  }

  beforeEach(() => {
    localStorage.clear()
    // Not a first visit: what a tree asks before its pages has a spec of its own.
    notAFirstVisit()
    installFakeDialog()
    server = new FakeTreeServer()
    server.unlocked = true
    vi.stubGlobal('Worker', FakeTreeWorker)
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_tree_starts_at_the_viewer_with_everybody_in_their_place', async () => {
    const { host, card, label, find, url } = await render()

    expect(label('1')).toBe('Zelpha Glimworth. tú. Vive. Otros papás. Ver su página')
    expect(label('2')).toBe('Krellan Glimworth. tu padre. n. 1950')
    expect(label('4')).toContain('tu abuelo')
    // A grandparent whom nobody recorded has their place, as an empty ring; farther up nobody
    // stands where nobody is known: a short dashed line, and words in the table.
    expect(card('7')!.closest('rt-tree-card')!.getAttribute('data-kind')).toBe('unknown')
    expect(label('7')).toBe('No se sabe quién fue la mamá de Quorina Ñandrél')
    expect(card('5+')).toBeNull()
    expect(host.querySelector('[data-line="gap"]')!.getAttribute('d')).not.toBe('')
    expect(label('8')).toContain('También en otra rama')
    expect(find('focus')).toBeNull()
    expect(url()).toBe(HOME)
  })

  it('test_a_tap_moves_the_focus_a_second_one_opens_the_page_and_back_returns', async () => {
    const { card, press, choose, focusIs, url, text, back, find } = await render()
    await choose('4')
    await focusIs('Íñigo Glimworth')
    expect(url()).toBe(`${HOME}?focus=grandpa`)
    expect(text('focus')).toContain('El árbol empieza en Íñigo Glimworth')
    expect(text('relation')).toBe('Es tu abuelo.')

    await press(card('1'))
    expect(url()).toBe('/t/glim/persona/grandpa')
    await back()
    await vi.waitFor(() => expect(find('chart')).not.toBeNull())
    await focusIs('Íñigo Glimworth')
    await back()
    await focusIs('Zelpha Glimworth')
    expect(url()).toBe(HOME)
  })

  it('test_whoever_was_chosen_is_said_over_the_drawing_until_it_is_closed', async () => {
    const { choose, focusIs, find, text, press, url } = await render()
    // Whoever looks is where the tree starts, and nobody chose them.
    expect(find('peek')).toBeNull()
    await choose('4')
    await focusIs('Íñigo Glimworth')
    await vi.waitFor(() => expect(find('peek')).not.toBeNull())
    expect(text('peek')).toContain('Íñigo Glimworth')
    expect(text('peek')).toContain('Es tu abuelo paterno.')
    expect(find('peek.page')!.getAttribute('href')).toBe('/t/glim/persona/grandpa')

    await press(find('peek')!.querySelector('[data-testid="peek.close"]'))
    expect(find('peek')).toBeNull()
    // Closed, and still in the middle; the next one is said again.
    expect(url()).toBe(`${HOME}?focus=grandpa`)
    await choose('c dad')
    await focusIs('Krellan')
    await vi.waitFor(() => expect(text('peek')).toContain('Krellan'))
  })

  it('test_the_panel_says_the_way_and_the_family_and_a_relative_comes_to_the_middle', async () => {
    const { host, find, text, press, focusIs, url } = await render()
    const part = (id: string) => host.querySelector<HTMLElement>(`[data-testid="panel.${id}"]`)
    expect(part('nobody')!.textContent).toContain('Nadie elegido todavía')
    await press(part('seeList'))
    expect(url()).toBe(`${HOME}?look=table`)
    await press(host.querySelector('[data-testid="panel.tab.person"]'))
    expect(url()).toBe(HOME)

    await TestBed.inject(Router).navigateByUrl(`${HOME}?focus=grandpa`)
    await vi.waitFor(() => expect(part('person')).not.toBeNull())
    expect(spokenText(part('way'))).toBe('Llegas así: Tú › Krellan › Íñigo')
    expect(text('panel')).toContain('Es tu abuelo paterno.')
    await press(part('children')!.querySelector('button'))
    await focusIs('Krellan')
    expect(find('panel.page')!.getAttribute('href')).toBe('/t/glim/persona/dad')
    await press(find('panel.back'))
    await focusIs('Zelpha')
  })

  it('test_there_is_one_tap_back_to_oneself', async () => {
    const { find, press, focusIs, url } = await render(fictionalFamily(), '?focus=grandpa')
    await press(find('focus')!.querySelector('button'))
    await focusIs('Zelpha Glimworth')

    expect(url()).toBe(HOME)
    expect(find('focus')).toBeNull()
  })

  it('test_going_back_finds_the_drawing_as_it_was_left', async () => {
    const page = await render()
    await page.option('options.zoomIn')
    await page.option('options.zoomIn')
    const left = page.window()
    await page.press(page.card('1'))
    expect(page.url()).toBe('/t/glim/persona/root')
    await page.back()
    await vi.waitFor(() => expect(page.find('chart')).not.toBeNull())

    expect(page.window()).toBe(left)
  })

  it('test_partners_and_children_are_around_their_own', async () => {
    const { label, choose, focusIs } = await render(fictionalFamily(), '?focus=dad')
    expect(label('p mum')).toContain('Quorina Ñandrél')
    expect(label('p other')).not.toBe('')
    expect(label('c halfSister')).toContain('Ombria Glimworth')

    await choose('c halfSister')
    await focusIs('Ombria')
  })

  it('test_an_edge_says_how_much_is_beyond_and_the_line_is_followed_step_by_step', async () => {
    const page = await render(longLine(40), '?gen=3')
    const { host, label, press, choose, url, find, text, rows } = page
    expect(label('8+')).toBe('37 generaciones más arriba de Vexlo3. Seguir esta línea')
    expect(text('known')).toBe('Se conocen 40 generaciones por la línea más larga.')

    await choose('8+')
    await vi.waitFor(() => expect(label('2000+')).toContain('27 generaciones más'))
    expect(url()).toBe(`${HOME}?gen=3&open=1000`)
    // The next step takes the place of this one in the address.
    await choose('2000+')
    await vi.waitFor(() => expect(host.querySelector('[data-mark$="+"]')).not.toBeNull())
    await vi.waitFor(() => expect(url()).toBe(`${HOME}?gen=3&open=400000`))
    expect(find('trail')).not.toBeNull()

    await press(find('close'))
    await vi.waitFor(() => expect(label('8+')).toContain('37 generaciones'))
    expect(url()).toBe(`${HOME}?gen=3`)
    expect(rows()).toEqual([])
  })

  it('test_more_and_fewer_generations', async () => {
    const { host, text, url, find, press } = await render(longLine(40))
    expect(text('generations')).toBe('6 generaciones')
    const [fewer, more] = find('generations')!.querySelectorAll('button')
    for (let times = 0; times < 3; times++) await press(fewer)
    await vi.waitFor(() => expect(host.querySelector('[data-mark="8+"]')).not.toBeNull())

    expect(url()).toBe(`${HOME}?gen=3`)
    expect(text('generations')).toBe('3 generaciones')
    expect(fewer.disabled).toBe(true)
    for (let times = 0; times < 9; times++) await press(more)
    expect(url()).toBe(`${HOME}?gen=12`)
    expect(more.disabled).toBe(true)
  })

  it.each([3, 6, 12])(
    'test_the_table_has_whom_the_drawing_has_at_depth: %d',
    async (gen) => {
      const tree = syntheticTree({ seed: 5, personCount: 900, depth: 14, collapseRate: 0 })
      const page = await render(tree, `?gen=${gen}`)
      const drawing = page.drawing()
      const drawn = [drawing.ancestors, drawing.partners, drawing.children].flat()
      const persons = drawn.filter(({ kind }) => kind === 'person')
      await page.option('view.table')
      const more = () => page.find('moreRows')
      const first = page.rows().length
      expect(first).toBeLessThanOrEqual(300)
      if (more()) {
        const [, shown, all] = /van ([\d,]+) de ([\d,]+)/.exec(page.text('moreRows'))!
        expect(+shown.replace(',', '')).toBe(first)
        expect(+all.replace(',', '')).toBe(drawn.length)
      }
      // One part of the rows after another, never all of them.
      const rows = new Map<string | undefined, string>()
      const read = () => {
        expect(page.rows().length).toBeLessThanOrEqual(300)
        for (const row of page.rows()) rows.set(row.dataset['place'], spokenText(row))
      }
      read()
      while (more()) {
        await page.press(more())
        read()
      }
      if (rows.size > 300) {
        const last = page.rows()[0].dataset['place']
        await page.press(page.find('earlierRows'))
        expect(document.activeElement!.closest('[data-place]')).not.toBeNull()
        expect(page.rows()[0].dataset['place']).not.toBe(last)
      }
      expect([...rows.keys()].sort()).toEqual(drawn.map(({ id }) => id).sort())
      expect(persons.length).toBeGreaterThan(gen === 3 ? 10 : 60)
      for (const { id, name, lines } of persons) {
        expect(rows.get(id)).toContain(name)
        // Of the living the table has the year that the snapshot gives, the card that they live.
        for (const line of lines)
          if (line !== 'Vive') expect(rows.get(id)).toContain(line.replace(/\s+/g, ' '))
      }
    },
    60_000
  )

  it('test_the_other_parents_are_one_tap_away_from_near', async () => {
    const { option, host, press, focusIs, find, text, url } = await render()
    await option('options.zoomIn')
    await press(host.querySelector<HTMLElement>('[data-action="parents"]'))
    await vi.waitFor(() => expect(find('parent')).not.toBeNull())
    expect(text('parent')).toContain('Brisella Skrindle')
    expect(text('parent')).toContain('por adopción')

    await press(find('parent'))
    await focusIs('Brisella Skrindle')
    expect(url()).toBe(`${HOME}?focus=grandma`)
    expect(find('parent')).toBeNull()
  })

  describe('seen by somebody the tree does not have', () => {
    const asGreatGrandchild = () =>
      rememberViewer(
        rememberedDescendant({
          personId: 'mum',
          line: ['father', 'mother', 'mother'],
          partnerId: null,
        })
      )
    const BETWEEN = 'Un familiar que no está en el árbol'

    it('test_the_table_says_nothing_about_parents_that_no_record_is_missing', async () => {
      asGreatGrandchild()
      const { rows } = await render(fictionalFamily(), '?look=table&gen=5')
      const read = rows().map(spokenText)

      expect(read[0]).toMatch(/^Tú /)
      expect(read.filter((row) => row.startsWith(BETWEEN))).toHaveLength(2)
      // The gaps of the tree on the way up are of its records, and of nobody else.
      expect(read.filter((row) => row.startsWith('No se sabe'))).toEqual([
        'No se sabe quién fue la mamá de Quorina Ñandrél',
        'No se sabe quién fue la mamá de Yortu Ñandrél',
      ])
      expect(read.join(' | ')).not.toMatch(/de Tú( |$)|de Un familiar|de un familiar/)
    })

    it('test_nobody_of_the_device_is_offered_a_page_or_a_tree_that_does_not_exist', async () => {
      asGreatGrandchild()
      const { option, rows, label, card } = await render(fictionalFamily(), '?look=table&gen=5')
      const from = (row: HTMLElement) => row.querySelector('[data-testid="familyTree.from"]')
      const between = rows().filter((row) => spokenText(row).startsWith(BETWEEN))
      const mum = rows().find((row) => spokenText(row).startsWith('QÑ Quorina'))!
      expect(mum.querySelector('rt-face')).not.toBeNull()

      // A tree is drawn from a person of it, or from the viewer: never from somebody in between.
      expect(between.map(from)).toEqual([null, null])
      expect(from(mum)).not.toBeNull()
      for (const row of [rows()[0], ...between]) {
        expect(row.querySelector('a')!.getAttribute('href')).toBeNull()
      }
      expect(mum.querySelector('a')!.getAttribute('href')).toBe('/t/glim/persona/mum')

      await option('view.chart')
      await vi.waitFor(() => expect(card('1')).not.toBeNull())
      // The card in the middle leads to a page; "you" have none, so it does not say so.
      expect(label('1')).toMatch(/^Tú\./)
      expect(label('1')).not.toContain('Ver su página')
      expect(spokenText(card('1'))).not.toContain('Ver su página')
    })

    it('test_relatives_who_are_not_in_the_tree_are_dashed_rings_and_nobody_to_choose', async () => {
      asGreatGrandchild()
      const { host, card, label, press, url } = await render()
      const missing = host.querySelectorAll('[data-tree-stage] rt-face .border-dashed')

      // The two between them and the tree, and the other parent of each: nobody else is missed.
      expect(missing.length).toBeGreaterThanOrEqual(3)
      expect(spokenText(card('1')!.querySelector('rt-face'))).toBe('Tú')
      expect(label('3')).toBe('No está en el árbol')
      await press(card('2'))
      await press(card('2'))
      expect(url()).toBe(HOME)
    })

    it('test_the_card_in_the_middle_still_says_where_it_leads_for_a_person_of_the_tree', async () => {
      asGreatGrandchild()
      const { label, card } = await render(fictionalFamily(), '?focus=mum')

      expect(label('1')).toContain('Ver su página')
      expect(spokenText(card('1'))).toContain('Ver su página')
    })
  })

  it('test_the_table_has_the_same_persons_gaps_and_actions', async () => {
    const { option, rows, press, url, focusIs, find, host } = await render(
      fictionalFamily(),
      '?look=table&gen=3'
    )
    const read = () => rows().map(spokenText)
    expect(read()[0]).toContain('Zelpha Glimworth')
    expect(read()).toContain('No se sabe quién fue la mamá de Quorina Ñandrél')
    const saying = (text: string) => rows().filter((row) => row.textContent.includes(text))
    const [full] = saying('También en otra rama')
    const [reference] = saying('Ya está en el árbol')
    expect([full, reference].map((row) => row.dataset['place'])).toEqual(['8', 'c'])
    expect(
      reference.querySelector('[data-testid="familyTree.elsewhere"]')!.getAttribute('aria-label')
    ).toMatch(/^Ya está en el árbol; ir a su lugar: Quimbo/)
    for (const [from, to] of [
      [full, reference],
      [reference, full],
    ]) {
      await press(from.querySelector<HTMLElement>('[data-testid="familyTree.elsewhere"]'))
      expect(document.activeElement).toBe(to.querySelector('a'))
    }
    expect(find('otherParents')).not.toBeNull()

    await press(find('open'))
    await vi.waitFor(() => expect(url()).toContain('open=10'))
    await vi.waitFor(() => expect(read().join()).toContain('Zorvan Tarnablix'))
    await press(host.querySelector<HTMLElement>('[data-place="2"] [data-testid="familyTree.from"]'))
    await vi.waitFor(() => expect(rows()[0].textContent).toContain('Krellan'))
    expect(url()).toBe(`${HOME}?look=table&gen=3&focus=dad`)
    await option('view.chart')
    await focusIs('Krellan')
  })

  describe('without a limit', () => {
    /** Nobody asks for more, and nothing moves. */
    const still = ({ find }: Awaited<ReturnType<typeof render>>) =>
      vi.waitFor(() => expect(find('chart')!.hasAttribute('data-growing')).toBe(false))
    const drag = async (page: Awaited<ReturnType<typeof render>>, down: number) => {
      const stage = page.host.querySelector<HTMLElement>('[data-tree-stage]')!
      stage.setPointerCapture = () => undefined
      for (const [type, y] of [
        ['pointerdown', 100],
        ['pointermove', 100 + down],
        ['pointerup', 100 + down],
      ] as const) {
        stage.dispatchEvent(
          new PointerEvent(type, {
            ...{ clientX: 100, clientY: y, pointerId: 1, buttons: 1, button: 0, bubbles: true },
          })
        )
      }
      await page.settle()
      await still(page)
    }
    const highest = ({ drawing }: Awaited<ReturnType<typeof render>>) =>
      Math.max(...drawing().ancestors.map(({ generation }) => generation))
    const wide = () =>
      syntheticTree({ seed: 3, personCount: 3000, depth: 12, collapseRate: 0.2, siblingRate: 0 })

    it('test_moving_up_opens_the_next_generations_and_the_address_stays', async () => {
      const page = await render(longLine(60), '?gen=3')
      expect(highest(page)).toBe(4)
      for (let times = 0; times < 6; times++) await drag(page, 400)

      expect(highest(page)).toBeGreaterThan(8)
      expect(page.url()).toBe(`${HOME}?gen=3`)
      expect(page.text('generations')).toBe('3 generaciones')
      // Another start is another drawing, and so is a reload.
      await page.press(page.find('generations')!.querySelectorAll('button')[1])
      await vi.waitFor(() => expect(highest(page)).toBe(5))
    })

    it('test_all_that_is_near_opens_step_after_step_up_to_the_ceiling_and_says_so', async () => {
      const tree = syntheticTree({
        ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 280 },
        ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
      })
      const page = await render(tree)
      const persons = () =>
        page.drawing().ancestors.filter(({ kind }) => kind === 'person' || kind === 'reference')
      const first = persons().length
      // A small move from afar opens some, and no thousands of dots.
      await page.option('options.whole')
      await drag(page, 14)
      expect(persons().length).toBeGreaterThan(first)
      expect(persons().length).toBeLessThan(1500)
      for (let times = 0; times < 60 && page.find('note') === null; times++) {
        await page.option('options.whole')
        await page.option('options.grow')
        await still(page)
      }

      const most = first + MOST_GROWN_PLACES
      expect(persons().length).toBeGreaterThan(most - 100)
      // The last step can go over it by what one step has.
      expect(persons().length).toBeLessThan(most + 24 * 6)
      expect(page.text('note')).toContain('Ya son muchas personas')

      // From near, what is far away folds as soon as more opens where one is.
      for (let times = 0; times < 5; times++) await page.option('options.zoomIn')
      await still(page)
      expect(persons().length).toBeGreaterThan(most - 100)
      await page.option('options.grow')
      await vi.waitFor(() => expect(persons().length).toBeLessThan(0.9 * most))
      await still(page)
      expect(persons().length).toBeLessThan(most + 24 * 6)
      expect(page.find('note')).toBeNull()
    }, 60_000)

    /** A finger is down, and what was asked for before it came has its answer. */
    async function held(page: Awaited<ReturnType<typeof render>>) {
      const asked = vi.spyOn(FakeTreeWorker.prototype, 'postMessage')
      const stage = page.host.querySelector<HTMLElement>('[data-tree-stage]')!
      stage.setPointerCapture = () => undefined
      const finger = (type: string, y: number) =>
        stage.dispatchEvent(
          new PointerEvent(type, {
            ...{ clientX: 100, clientY: y, pointerId: 1, buttons: 1, button: 0, bubbles: true },
          })
        )
      finger('pointerdown', 100)
      finger('pointermove', 160)
      const open = page
        .drawing()
        .ancestors.filter(({ kind }) => kind === 'more')
        .map(({ id }) => id)
      page.chart().rest.emit({ open, near: [], isAsked: false })
      await page.settle()
      // More than the worker needs.
      for (let turn = 0; turn < 20; turn++) await new Promise((next) => setTimeout(next))
      await page.settle()
      const branches = () =>
        asked.mock.calls
          .map(([message]) => JSON.stringify((message as { query?: unknown }).query))
          .filter((query) => query?.includes('familyTreeBranches'))
      return { branches, release: () => finger('pointerup', 160) }
    }

    it('test_what_came_waits_until_the_finger_is_up_and_is_asked_for_once', async () => {
      const page = await render(longLine(60), '?gen=3')
      const { branches, release } = await held(page)
      expect(branches()).toHaveLength(1)
      expect(highest(page)).toBe(4)

      release()
      await vi.waitFor(() => expect(highest(page)).toBeGreaterThan(4))
      await still(page)
      expect(new Set(branches()).size).toBe(branches().length)
    })

    it('test_what_came_for_one_drawing_never_grows_on_another', async () => {
      const page = await render(longLine(60), '?gen=3')
      const { release } = await held(page)
      await TestBed.inject(Router).navigateByUrl(`${HOME}?gen=3&focus=p20`)
      await vi.waitFor(() => expect(page.drawing().ancestors[0].key).toBe('p20'))
      release()
      await page.settle()
      await still(page)
      const line = page.drawing().ancestors.filter(({ kind }) => kind === 'person')

      expect(line.map(({ key }) => key)).toEqual(line.map((_, at) => `p${20 + at}`))
    })

    it('test_a_reference_in_the_table_leads_to_a_row_that_is_not_shown', async () => {
      const page = await render(wide(), '?gen=11')
      const marks = page.drawing().ancestors
      await page.option('view.table')
      const shown = (id: string) => page.host.querySelector(`[data-place="${id}"]`)
      const homes = new Map(
        marks.filter(({ kind }) => kind === 'person').map(({ key, id }) => [key, id])
      )
      await page.press(page.find('moreRows'))
      const reference = marks.find(
        ({ kind, key, id }) =>
          kind === 'reference' && shown(id) !== null && shown(homes.get(key)!) === null
      )!
      const home = homes.get(reference.key)!
      await page.press(
        shown(reference.id)!.querySelector<HTMLElement>('[data-testid="familyTree.elsewhere"]')
      )

      expect(shown(home)!.contains(document.activeElement)).toBe(true)
    })

    it('test_what_grew_is_there_after_going_back', async () => {
      const page = await render(longLine(60), '?gen=3')
      for (let times = 0; times < 4; times++) await drag(page, 400)
      const [before, window] = [highest(page), page.window()]
      expect(before).toBeGreaterThan(5)
      await TestBed.inject(Router).navigateByUrl('/t/glim/persona/p2')
      await page.settle()
      await page.back()
      await vi.waitFor(() => expect(page.find('chart')).not.toBeNull())
      await page.settle()

      expect(highest(page)).toBe(before)
      expect(page.window()).toBe(window)
    })

    it('test_a_button_opens_one_step_and_says_how_much_came', async () => {
      const page = await render(longLine(60), '?gen=3')
      await page.option('options.grow')
      await vi.waitFor(() => expect(highest(page)).toBeGreaterThanOrEqual(6))

      expect(page.text('options.grow')).toBe('Abrir más arriba')
      const news = page.host.querySelector('rt-family-tree [aria-live="polite"]')!
      expect(news.textContent).toMatch(/^Se abrieron \d+ lugares más arriba\.$/)
    })

    it('test_a_line_is_followed_from_what_grew_and_closing_it_closes_both', async () => {
      const page = await render(longLine(60), '?gen=3')
      await page.option('options.grow')
      await still(page)
      const top = highest(page)
      const edge = page.drawing().ancestors.find(({ kind }) => kind === 'more')!
      if (page.card(edge.id) === null) await page.option('options.grow')
      await still(page)
      const [last] = page.drawing().ancestors.filter(({ kind }) => kind === 'more')
      page.tapOn(last)
      await vi.waitFor(() => expect(highest(page)).toBeGreaterThan(top + 8))
      expect(page.url()).toContain('open=')
      await page.press(page.find('close'))
      await vi.waitFor(() => expect(highest(page)).toBe(4))
    })

    it('test_a_reference_says_whose_it_is_and_that_they_are_there_already', async () => {
      const page = await render(fictionalFamily(), '?gen=4')
      const who = page.label('8').replace(/\. También en otra rama.*$/, '')
      expect(who).toContain('Quimbo Vexlantis')
      expect(page.label('c')).toBe(`${who}. Ya está en el árbol; ir a su lugar`)
      expect(page.label('8')).toContain('También en otra rama')
      await page.press(page.card('c'))
      await page.press(page.card('c'))
      expect(page.url()).toBe(`${HOME}?gen=4`)
    })

    it('test_the_table_and_the_drawing_agree_after_it_grew_with_the_references', async () => {
      const page = await render(wide(), '?gen=4')
      await page.option('options.grow')
      await vi.waitFor(() => expect(highest(page)).toBeGreaterThan(5))
      await still(page)
      const { ancestors, partners, children } = page.drawing()
      const all = [...ancestors, ...partners, ...children]
      await page.option('view.table')
      const rows = new Set(page.rows().map((row) => row.dataset['place']))
      while (page.find('moreRows')) {
        await page.press(page.find('moreRows'))
        for (const row of page.rows()) rows.add(row.dataset['place'])
      }

      expect(ancestors.some(({ kind }) => kind === 'reference')).toBe(true)
      expect([...rows].sort()).toEqual(all.map(({ id }) => id).sort())
    })

    it('test_the_generations_beside_it_have_their_century', async () => {
      const page = await render(fictionalFamily(), '?gen=4')
      await drag(page, 30)
      const names = [...page.host.querySelectorAll('[data-generation]')].map((one) =>
        spokenText(one)
      )

      expect(names).toContain('Gen. 2 · s. XX')
      expect(names).toContain('Gen. 3 · s. XIX')
    })

    it('test_the_century_is_of_the_births_in_view_and_a_span_when_they_are_of_several', async () => {
      const page = await render(
        smallTree({
          root: { father: 'dad', mother: 'mum' },
          dad: { father: 'a', mother: 'b' },
          mum: { father: 'c', mother: 'd' },
          ...{ a: { born: 1690 }, b: { born: 1650 }, c: { born: 1790 }, d: { died: 1880 } },
        })
      )
      const named = (generation: number) =>
        spokenText(page.host.querySelector(`[data-generation="${generation}"]`))
      const at = async (x: number, zoom: number) => {
        const { foot } = page.chart()['layout']().rows.get(2)!
        page.chart()['own'].set({ x, y: 300 - foot * zoom, zoom })
        await page.settle()
      }
      await at(195, 90)
      expect(named(1)).toBe('Gen. 1')
      expect(named(2)).toBe('Gen. 2 · s. XVII–XVIII')
      const x = (id: string) => page.chart()['layout']().byId.get(id)!.x
      await at(195 - 400 * x('4'), 400)
      expect(named(2)).toBe('Gen. 2 · s. XVII')
      await at(195 - 400 * x('6'), 400)
      expect(named(2)).toBe('Gen. 2 · s. XVIII')
      await at(150 - 400 * x('7'), 400)
      expect(named(2)).toBe('Gen. 2')
      TestBed.inject(LanguageService).choose('en')
      await at(195, 90)
      expect(named(2)).toBe('Gen. 2 · 17th–18th c.')
    })
  })

  it('test_the_living_have_only_what_the_snapshot_gives', async () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'dad')!.living = true
    for (const policy of ['full', 'hidden'] as const) {
      const { label } = await render(redactLiving(tree, policy))
      expect(label('2')).toContain('Vive')
      // The dates of the living are the server's decision.
      expect(label('2').includes('1950')).toBe(policy === 'full')
      expect(label('2').startsWith('Krellan')).toBe(policy === 'full')
    }
  })

  it('test_a_viewer_without_known_parents_has_an_honest_page', async () => {
    const { text, find } = await render(smallTree({ root: {} }))

    expect(text('empty')).toContain('Todavía no conocemos a tus papás')
    expect(find('chart')).toBeNull()
    expect(find('generations')).toBeNull()
  })

  it('test_a_viewer_with_children_and_no_parents_still_has_a_tree', async () => {
    const { option, label, rows } = await render(smallTree({ root: {}, kid: { mother: 'root' } }))
    expect(label('c kid')).not.toBe('')

    await option('view.table')
    expect(rows().map(spokenText).join()).toContain('No se sabe quiénes fueron los papás')
  })

  it('test_the_whole_screen_keeps_the_tree_and_back_returns_to_the_page_with_it', async () => {
    const { option, host, card, press, find, window, focusIs, url, text, label } = await render()
    await option('options.zoomIn')
    const before = window()
    const button = (id: string) => host.querySelector<HTMLElement>(`[data-testid="stage.${id}"]`)
    history.pushState(null, '')
    const length = history.length
    await press(button('enter'))
    expect([window(), url()]).toEqual([before, HOME])
    expect(find('chart')!.closest('rt-stage-frame')!.hasAttribute('data-whole')).toBe(true)
    // The table is in the page: leaving is the way to it.
    expect(host.querySelector('rt-stage-frame [data-testid^="familyTree.view"]')).toBeNull()

    // Whoever comes to the middle meanwhile adds no step to go back.
    const added = vi.spyOn(TestBed.inject(Location), 'go')
    await press(card('4'))
    await focusIs('Íñigo Glimworth')
    expect([url(), added.mock.calls]).toEqual([`${HOME}?focus=grandpa`, []])
    expect(button('leave')).not.toBeNull()

    await press(button('leave'))
    expect(label('1')).toContain('Íñigo Glimworth')
    expect(text('focus')).toContain('Íñigo Glimworth')
    expect(history.length).toBe(length + 1)
  })

  it('test_an_address_of_nobody_leads_back_to_the_viewer', async () => {
    const { find, press, focusIs, url } = await render(fictionalFamily(), '?focus=nobody')
    expect(find('unknown')).not.toBeNull()

    await press(find('unknown')!.querySelector('a'))
    await focusIs('Zelpha')
    expect(url()).toBe(HOME)
  })

  it('test_a_failed_tree_can_be_tried_again', async () => {
    const ask = WorkerTreeEngine.prototype.ask as (query: object) => Promise<never>
    const failing = vi.spyOn(WorkerTreeEngine.prototype, 'ask').mockImplementation(function (
      this: WorkerTreeEngine,
      query: { kind: TreeQueryKind }
    ) {
      return query.kind === 'familyTree'
        ? Promise.reject(new Error('broken'))
        : ask.call(this, query)
    })
    const { find, press } = await render()
    expect(find('failed')).not.toBeNull()

    failing.mockRestore()
    await press(find('failed')!.querySelector('button'))
    await vi.waitFor(() => expect(find('chart')).not.toBeNull())
  })

  it('test_the_page_speaks_english_and_moves_nothing', async () => {
    const { option, label, window, settle, rows } = await render()
    await option('options.zoomIn')
    const before = window()
    TestBed.inject(LanguageService).choose('en')
    await vi.waitFor(() => expect(label('2')).toContain('your father'))
    await settle()

    expect(window()).toBe(before)
    await option('view.table')
    expect(rows().map(spokenText)).toContain('Nobody knows who the mother of Quorina Ñandrél was')
  })
})
