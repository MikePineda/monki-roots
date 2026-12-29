import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, RouterOutlet } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { FakeTreeWorker } from '../../../testing/fake-tree-worker'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { spokenText } from '../../../testing/spoken-text'
import { SNAPSHOT_CACHE } from '../../core/tree/snapshot_cache'
import { TreeStore } from '../../core/tree/tree.store'
import { TopSearch } from './top_search'

@Component({ imports: [RouterOutlet, TopSearch], template: '<app-top-search /><router-outlet />' })
class Page {}

describe('TopSearch', () => {
  async function render() {
    const server = new FakeTreeServer()
    server.unlocked = true
    server.snapshot = fictionalSnapshot(fictionalFamily())
    vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter([{ path: '**', component: Page }]),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    await TestBed.inject(TreeStore).open('glim')
    const harness = await RouterTestingHarness.create('/t/glim')
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    const field = host.querySelector('input')!
    const type = (text: string) => {
      field.value = text
      field.dispatchEvent(new Event('input'))
    }
    const people = () => [...host.querySelectorAll('[data-testid="people.person"]')]
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    return { host, harness, field, type, people, find, router: TestBed.inject(Router) }
  }

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('Worker', FakeTreeWorker)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('test_the_answers_come_on_any_page_and_go_with_the_next_one', async () => {
    const { host, type, field, people, router, find } = await render()
    type('inigo')
    await vi.waitFor(() => expect(people()).toHaveLength(1))

    expect(people()[0].getAttribute('href')).toBe('/t/glim/persona/grandpa')
    expect(spokenText(find('search.count'))).toBe('1 persona con «inigo»')
    expect(router.url).toBe('/t/glim')
    await router.navigateByUrl('/t/glim/persona/grandpa')
    await vi.waitFor(() => expect(host.querySelector('[role="group"]')).toBeNull())
    expect(field.value).toBe('')
  })

  it('test_all_of_them_are_in_the_page_that_searches_and_the_text_in_no_address', async () => {
    const { type, find, field, router } = await render()
    type('glimworth')
    await vi.waitFor(() => expect(find('search.count')?.textContent).toContain('«glimworth»'))
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

    await vi.waitFor(() => expect(router.url).toBe('/t/glim/buscar'))
    expect(
      JSON.stringify(history.state) +
        JSON.stringify(router.lastSuccessfulNavigation()?.extras.state)
    ).toContain('glimworth')
  })

  it('test_nobody_found_says_what_to_try_and_a_surname_is_one_press_away', async () => {
    const { type, find, field } = await render()
    type('Glinworth')
    await vi.waitFor(() => expect(find('search.surname')).not.toBeNull())

    expect(spokenText(find('search.none'))).toContain('Nadie se llama «Glinworth»')
    find('search.surname')!.click()
    await vi.waitFor(() => expect(field.value).toBe('Glimworth'))
  })
})
