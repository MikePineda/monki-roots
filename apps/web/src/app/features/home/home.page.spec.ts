import { TestBed, type ComponentFixture } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import type { HealthReport } from '@monkiroots/shared'
import { FakeBrowserTabs } from '../../../testing/fake-tree-lock-channel'
import { i18nTesting } from '../../../testing/i18n-testing'
import { HealthClient } from '../../core/health/health.client'
import { OPENED_TREES_KEY, OpenedTrees } from '../../core/opened_trees/opened_trees'
import { TREE_LOCK_CHANNEL } from '../../core/tree/tree_lock_channel'
import HomePage from './home.page'

const REPORT: HealthReport = { status: 'ok', version: '1.2.3', sha: 'abc1234' }

describe('HomePage', () => {
  let read: ReturnType<typeof vi.fn<HealthClient['read']>>
  let fixture: ComponentFixture<HomePage>
  let tabs: FakeBrowserTabs

  function render() {
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter([]),
        { provide: HealthClient, useValue: { read } },
        { provide: TREE_LOCK_CHANNEL, useValue: tabs.newTab() },
      ],
    })
    fixture = TestBed.createComponent(HomePage)
    fixture.detectChanges()
  }

  const find = (id: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="home.health.${id}"]`)

  beforeEach(() => {
    localStorage.clear()
    tabs = new FakeBrowserTabs()
  })

  it('test_the_home_lists_only_trees_opened_on_this_device', async () => {
    const asked = vi.spyOn(globalThis, 'fetch')
    read = vi.fn<HealthClient['read']>().mockResolvedValue(REPORT)
    render()
    const host = fixture.nativeElement as HTMLElement
    expect(host.querySelector('[data-testid="home.empty"]')?.textContent).toContain(
      'el enlace que te mandó tu familia'
    )
    expect(host.querySelector('a')).toBeNull()

    TestBed.inject(OpenedTrees).remember({ slug: 'glim', name: 'Familia Glimworth' })
    await fixture.whenStable()

    const links = [...host.querySelectorAll('a')]
    expect(links.map((link) => [link.getAttribute('href'), link.textContent?.trim()])).toEqual([
      ['/t/glim', 'Familia Glimworth'],
    ])
    expect(host.querySelector('[data-testid="home.empty"]')).toBeNull()
    expect(asked).not.toHaveBeenCalled()
  })

  it('test_the_home_page_forgets_a_tree_closed_in_another_tab', async () => {
    read = vi.fn<HealthClient['read']>().mockResolvedValue(REPORT)
    localStorage.setItem(
      OPENED_TREES_KEY,
      JSON.stringify([
        { slug: 'glim', name: 'Familia Glimworth' },
        { slug: 'fizz', name: 'Familia Fizzlemoor' },
      ])
    )
    render()
    const links = () =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].map((link) =>
        link.getAttribute('href')
      )
    expect(links()).toEqual(['/t/glim', '/t/fizz'])

    tabs.newTab().announce('glim')
    await fixture.whenStable()

    expect(links()).toEqual(['/t/fizz'])
    expect(localStorage.getItem(OPENED_TREES_KEY)).not.toContain('glim')
  })

  it('test_home_shows_a_loading_state_while_the_server_answers', () => {
    read = vi.fn<HealthClient['read']>(() => new Promise(() => undefined))
    render()

    expect(find('loading')?.textContent).toContain('Consultando el servidor')
    expect(find('version')).toBeNull()
  })

  it('test_home_shows_the_api_version_and_sha', async () => {
    read = vi.fn<HealthClient['read']>().mockResolvedValue(REPORT)
    render()
    await fixture.whenStable()

    expect(find('version')?.textContent).toContain('Versión 1.2.3')
    expect(find('sha')?.textContent).toContain('abc1234')
    expect(find('loading')).toBeNull()
  })

  it('test_home_shows_an_error_and_recovers_on_retry', async () => {
    read = vi
      .fn<HealthClient['read']>()
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce(REPORT)
    render()
    await fixture.whenStable()
    expect(find('error')?.textContent).toContain('No se pudo leer')

    find('retry')?.click()
    await fixture.whenStable()

    expect(find('error')).toBeNull()
    expect(find('version')?.textContent).toContain('1.2.3')
  })
})
