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
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { appRoutes } from '../../app.routes'
import { LanguageService } from '../../core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import type { TreeQueryKind } from '../../core/tree/tree_queries'
import { TreeStore } from '../../core/tree/tree.store'
import { WorkerTreeEngine } from '../../core/tree/worker_tree_engine'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'

const HOME = '/t/glim/arbol'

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
      drawing: () =>
        (
          harness.fixture.debugElement.query(By.directive(RtFamilyTreeComponent))
            .componentInstance as RtFamilyTreeComponent
        ).drawing(),
      window: () => find('chart')!.getAttribute('data-window'),
      back: async () => {
        TestBed.inject(Location).back()
        await settle()
      },
      focusIs: (name: string) => vi.waitFor(() => expect(page.label('1')).toContain(name)),
    }
    await vi.waitFor(() => {
      const shown = ['view', 'empty', 'failed', 'unknown'].some(
        (id) => find(id) ?? host.querySelector(`[data-testid^="familyTree.${id}"]`)
      )
      if (!shown) throw new Error('still loading')
    })
    await settle()
    return page
  }

  beforeEach(() => {
    localStorage.clear()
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
    // Nobody stands where nobody is known: a short dashed line, and words in the table.
    expect([card('7'), card('5+')]).toEqual([null, null])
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

  it('test_there_is_one_tap_back_to_oneself', async () => {
    const { find, press, focusIs, url } = await render(fictionalFamily(), '?focus=grandpa')
    await press(find('focus')!.querySelector('button'))
    await focusIs('Zelpha Glimworth')

    expect(url()).toBe(HOME)
    expect(find('focus')).toBeNull()
  })

  it('test_going_back_finds_the_drawing_as_it_was_left', async () => {
    const page = await render()
    await page.press(page.find('zoomIn'))
    await page.press(page.find('zoomIn'))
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
      await page.press(page.find('view.table'))
      const more = () => page.find('moreRows')
      const first = page.rows().length
      expect(first).toBeLessThanOrEqual(300)
      if (more()) {
        const [, shown, all] = /van ([\d,]+) de ([\d,]+)/.exec(page.text('moreRows'))!
        expect(+shown.replace(',', '')).toBe(first)
        expect(+all.replace(',', '')).toBe(drawn.length)
      }
      while (more()) await page.press(more())

      const rows = new Map(page.rows().map((row) => [row.dataset['place'], spokenText(row)]))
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
    const { host, press, focusIs, find, text, url } = await render()
    await press(find('zoomIn'))
    await press(host.querySelector<HTMLElement>('[data-action="parents"]'))
    await vi.waitFor(() => expect(find('parent')).not.toBeNull())
    expect(text('parent')).toContain('Brisella Skrindle')
    expect(text('parent')).toContain('por adopción')

    await press(find('parent'))
    await focusIs('Brisella Skrindle')
    expect(url()).toBe(`${HOME}?focus=grandma`)
    expect(find('parent')).toBeNull()
  })

  it('test_the_table_has_the_same_persons_gaps_and_actions', async () => {
    const { rows, press, url, focusIs, find, host } = await render(
      fictionalFamily(),
      '?look=table&gen=3'
    )
    const read = () => rows().map(spokenText)
    expect(read()[0]).toContain('Zelpha Glimworth')
    expect(read()).toContain('No se sabe quién fue la mamá de Quorina Ñandrél')
    const twice = rows().filter((row) => row.textContent.includes('También en otra rama'))
    expect(twice.map((row) => row.dataset['place'])).toEqual(['8', 'c'])
    await press(twice[0].querySelector<HTMLElement>('[data-testid="familyTree.elsewhere"]'))
    expect(document.activeElement).toBe(twice[1].querySelector('a'))
    expect(find('otherParents')).not.toBeNull()

    await press(find('open'))
    await vi.waitFor(() => expect(url()).toContain('open=10'))
    await vi.waitFor(() => expect(read().join()).toContain('Zorvan Tarnablix'))
    await press(host.querySelector<HTMLElement>('[data-place="2"] [data-testid="familyTree.from"]'))
    await vi.waitFor(() => expect(rows()[0].textContent).toContain('Krellan'))
    expect(url()).toBe(`${HOME}?look=table&gen=3&focus=dad`)
    await press(find('view.chart'))
    await focusIs('Krellan')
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
    const { label, press, find, rows } = await render(
      smallTree({ root: {}, kid: { mother: 'root' } })
    )
    expect(label('c kid')).not.toBe('')

    await press(find('view.table'))
    expect(rows().map(spokenText).join()).toContain('No se sabe quiénes fueron los papás')
  })

  it('test_the_whole_screen_keeps_the_tree_and_back_returns_to_the_page_with_it', async () => {
    const { host, card, press, find, window, focusIs, url, text, label } = await render()
    await press(find('zoomIn'))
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
    const { label, press, find, window, settle, rows } = await render()
    await press(find('zoomIn'))
    const before = window()
    TestBed.inject(LanguageService).choose('en')
    await vi.waitFor(() => expect(label('2')).toContain('your father'))
    await settle()

    expect(window()).toBe(before)
    await press(find('view.table'))
    expect(rows().map(spokenText)).toContain('Nobody knows who the mother of Quorina Ñandrél was')
  })
})
