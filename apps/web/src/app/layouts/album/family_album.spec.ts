import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { below, descendantOf } from '../../../testing/descendants-of'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { visitingFamily } from '../../../testing/visiting-family'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import { FamilyAlbumOfViewer } from './family_album'

describe('FamilyAlbumOfViewer', () => {
  let faces: Set<string>

  async function render(look: (store: TreeStore) => unknown, tree: TreeData = visitingFamily()) {
    const server = new FakeTreeServer()
    server.unlocked = true
    server.snapshot = fictionalSnapshot(tree)
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter([]),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
        {
          provide: PortraitStore,
          useValue: {
            of: (id: string) =>
              faces.has(id) ? { src: `/portraits/${id}`, width: 4, height: 5 } : undefined,
          },
        },
      ],
    })
    const store = TestBed.inject(TreeStore)
    await store.open('glim')
    look(store)
    const fixture = TestBed.createComponent(FamilyAlbumOfViewer)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    await vi.waitFor(() => expect(host.querySelector('li')).not.toBeNull())
    await fixture.whenStable()
    const items = [...host.querySelectorAll<HTMLElement>('li')]
    const said = items.map((item) => {
      const heard = item.cloneNode(true) as HTMLElement
      for (const hidden of heard.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
      return heard.textContent!.replace(/\s+/g, ' ').trim()
    })
    const hrefs = items.map((item) => item.querySelector('a')?.getAttribute('href') ?? null)
    return { host, items, said, hrefs, store }
  }

  beforeEach(() => {
    localStorage.clear()
    faces = new Set()
    vi.stubGlobal('Worker', FakeTreeWorker)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_two_parents_of_one_gender_are_both_called_by_it', async () => {
    const { said } = await render(
      (store) => store.chooseViewer('me'),
      smallTree({
        me: { father: 'one', mother: 'two' },
        one: { gender: 'female', givenName: 'Brisella' },
        two: { gender: 'female', givenName: 'Fenna', father: 'three', mother: 'four' },
        three: { gender: 'male', givenName: 'Yortu' },
        four: { gender: 'male', givenName: 'Krellan' },
      })
    )
    expect(said).toEqual(expect.arrayContaining(['Brisella, tu mamá', 'Fenna, tu mamá']))
    expect(said).toEqual(
      expect.arrayContaining(['Yortu, tu abuelo materno', 'Krellan, tu abuelo materno'])
    )
  })

  it('test_somebody_of_the_tree_sees_themself_under_their_parents_and_grandparents', async () => {
    const { host, items, said, hrefs } = await render((store) => store.chooseViewer('root'))

    expect(said).toEqual([
      'Íñigo, tu abuelo paterno',
      'Brisella, tu abuela paterna',
      'Yortu, tu abuelo materno',
      'Fenna, tu abuela materna',
      'Krellan, tu papá',
      'Quorina, tu mamá',
      'Tú, Zelpha',
    ])
    expect(hrefs).toEqual(
      ['grandpa', 'grandma', 'mumsDad', 'mumsMum', 'dad', 'mum', 'root'].map(
        (id) => `/t/glim/persona/${id}`
      )
    )
    expect(host.querySelector('ul')?.getAttribute('aria-label')).toBe('Tú, tus papás y tus abuelos')
    // The colour of each grandparent; whoever comes from all four has none.
    const tints = items.map((item) => /bg-(branch-\d|warm)-soft/.exec(item.innerHTML)?.[1])
    expect(tints).toEqual([
      ...['branch-1', 'branch-2', 'branch-3', 'branch-4'],
      ...['warm', 'warm', 'warm'],
    ])
    expect(items.map((item) => item.querySelector('rt-face.outline-ink-1') !== null)).toEqual([
      ...Array(6).fill(false),
      true,
    ])
  })

  it('test_a_face_is_the_portrait_that_the_server_lets_be_seen_and_the_initials_otherwise', async () => {
    faces.add('grandpa')
    const { items } = await render((store) => store.chooseViewer('root'))

    expect(items[0].querySelector('img')?.getAttribute('src')).toBe('/portraits/grandpa')
    expect(items[1].querySelector('img')).toBeNull()
    expect(items[1].querySelector('rt-face')?.textContent?.trim()).toBe('BS')
  })

  it('test_a_living_person_the_tree_hides_is_said_by_what_they_are_to_you_and_nothing_else', async () => {
    const tree = visitingFamily()
    for (const person of tree.persons) {
      if (person.living) Object.assign(person, { givenName: '', surname: '', displayName: '' })
    }
    const { items, said, hrefs, host } = await render((store) => store.chooseViewer('root'), tree)

    expect(said.slice(4)).toEqual(['Tu papá', 'Tu mamá', 'Tú'])
    for (const item of items.slice(4)) {
      // A blank circle: no letters of a name, no image, and no dashed ring, for they are here.
      expect(item.querySelector('rt-face')?.textContent?.trim()).toBe('')
      expect(item.querySelector('img, .border-dashed')).toBeNull()
    }
    expect(hrefs[4]).toBe('/t/glim/persona/dad')
    expect(host.textContent).not.toMatch(/Krellan|Quorina|Zelpha/)
  })

  it('test_looking_as_somebody_else_the_relatives_are_theirs_and_nobody_is_you', async () => {
    const { host, said } = await render((store) => store.lookAs('dad'))

    expect(said).toEqual([
      'Quimbo, su abuelo paterno',
      'Wilmot, su abuela paterna',
      'No están en el árbol, sus abuelos maternos',
      'Íñigo, su papá',
      'Brisella, su mamá',
      'Krellan',
    ])
    expect(host.querySelector('.outline-ink-1')).toBeNull()
    expect(host.textContent).not.toContain('Tú')
  })

  it('test_whoever_only_looks_sees_the_person_the_tree_is_drawn_from_by_name', async () => {
    const { host, said } = await render(() => undefined)

    expect(said[4]).toBe('Krellan, su papá')
    expect(said.at(-1)).toBe('Zelpha')
    expect(host.querySelector('ul')?.getAttribute('aria-label')).toBe(
      'Zelpha, sus papás y sus abuelos'
    )
  })

  it('test_a_grandchild_the_tree_does_not_have_has_their_place_and_no_page', async () => {
    const viewer = descendantOf({ personId: 'mumsDad', role: 'father', partnerId: 'mumsMum' }, 2)
    const { said, hrefs, items } = await render((store) => store.chooseDescendantOf(viewer))

    expect(said).toEqual([
      'No están en el árbol, tus abuelos paternos',
      'Yortu, tu abuelo materno',
      'Fenna, tu abuela materna',
      'Tu papá No está en el árbol',
      'Tu mamá No está en el árbol',
      // The face itself says it, and nothing repeats it under the face.
      'Tú',
    ])
    expect(items.at(-1)!.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Tú')
    expect(hrefs.filter(Boolean)).toEqual(['/t/glim/persona/mumsDad', '/t/glim/persona/mumsMum'])
  })

  it('test_a_great_grandchild_sees_the_couple_that_the_tree_has', async () => {
    const { said } = await render((store) => store.chooseDescendantOf(below('grandpa', 3)))

    expect(said.slice(0, 4)).toEqual([
      'Íñigo, tu bisabuelo',
      'No está en el árbol, tu bisabuela',
      'No están en el árbol, tus abuelos paternos',
      'No están en el árbol, tus abuelos maternos',
    ])
  })
})
