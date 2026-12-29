import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RtGenerationListComponent, type ListedGeneration } from './generation-list.component'

const GENERATIONS: ListedGeneration[] = [
  { id: 1, label: 'Tus papás · 2 personas', short: 'Papás' },
  { id: 2, label: 'Tus abuelos · 1 persona', short: 'Abuelos', detail: '1 de 4' },
  { id: 3, label: 'Tus bisabuelos · 1 persona', short: 'Bisabuelos' },
].map((one) => ({
  ...one,
  people: [
    { id: `a${one.id}`, name: `Zorbel ${one.id}`, face: { initials: 'Z' }, link: '/zorbel' },
    // Somebody without a page.
    { id: `b${one.id}`, name: 'Un familiar', face: { missing: true }, link: null },
  ],
}))

describe('RtGenerationListComponent', () => {
  const page = document.documentElement
  beforeEach(() => page.style.setProperty('--breakpoint-desktop', '64rem'))
  afterEach(() => {
    vi.unstubAllGlobals()
    page.style.removeProperty('--breakpoint-desktop')
    document.body.replaceChildren()
  })

  async function render(value = 2, isDesktop = false) {
    vi.stubGlobal('matchMedia', () => ({
      ...{ matches: isDesktop, addEventListener: () => undefined },
      removeEventListener: () => undefined,
    }))
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(RtGenerationListComponent)
    const inputs = { generations: GENERATIONS, value, label: 'Todos', choiceLabel: 'Generaciones' }
    for (const [name, one] of Object.entries(inputs)) fixture.componentRef.setInput(name, one)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="people.${id}"]`)
    const names = () =>
      [...host.querySelectorAll('[data-testid="people.row"]')].map((row) => row.textContent!.trim())
    const press = async (id: string) => {
      find(id)!.click()
      await fixture.whenStable()
    }
    return { fixture, host, find, names, press }
  }

  it('test_a_phone_reads_one_generation_at_a_time_and_its_pill_says_which', async () => {
    const { find, names } = await render()

    expect(find('generation')!.textContent).toContain('Tus abuelos · 1 persona')
    expect(names()).toHaveLength(2)
    expect(names()[0]).toContain('Zorbel 2')
    expect([find('down')!.textContent!.trim(), find('up')!.textContent!.trim()]).toEqual([
      ...['Papás', 'Bisabuelos'],
    ])
  })

  it('test_the_buttons_at_the_foot_go_down_and_up_and_the_reader_starts_at_the_top', async () => {
    const { fixture, find, names, press } = await render()
    await press('up')

    expect(fixture.componentInstance.value()).toBe(3)
    expect(names()[0]).toContain('Zorbel 3')
    expect(find('up')).toBeNull()
    expect(document.activeElement).toBe(find('generation'))
    await press('down')
    await press('down')
    expect(names()[0]).toContain('Zorbel 1')
    expect(find('down')).toBeNull()
  })

  it('test_the_pill_opens_the_generations_and_one_of_them_closes_it', async () => {
    const { host, find, names, press } = await render()
    expect(find('generation')!.getAttribute('aria-expanded')).toBe('false')
    await press('generation')
    const choices = [...host.querySelectorAll<HTMLElement>('[data-testid^="people.choice."]')]
    expect(choices.map((one) => one.getAttribute('aria-pressed'))).toEqual([
      ...['false', 'true', 'false'],
    ])

    await press('choice.3')
    expect(names()[0]).toContain('Zorbel 3')
    expect(find('choice.3')).toBeNull()
    expect(document.activeElement).toBe(find('generation'))
  })

  it('test_a_generation_that_is_not_there_gives_way_to_the_farthest_that_is', async () => {
    const { names } = await render(9)
    expect(names()[0]).toContain('Zorbel 3')
  })

  it('test_the_side_of_a_desktop_runs_on_from_one_generation_to_the_next', async () => {
    const { host, find, names } = await render(2, true)

    expect(names()).toHaveLength(6)
    expect([...host.querySelectorAll('h3')].map((one) => one.textContent!.trim())).toEqual([
      ...['Tus papás · 2 personas', 'Tus abuelos · 1 persona', 'Tus bisabuelos · 1 persona'],
    ])
    expect(find('generation')).toBeNull()
  })

  it('test_whoever_has_no_page_is_read_and_not_pressed', async () => {
    const { host } = await render()
    const rows = [...host.querySelectorAll('[data-testid="people.row"]')]
    expect(rows.map(({ tagName }) => tagName)).toEqual(['A', 'DIV'])
  })
})
