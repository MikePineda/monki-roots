import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtHowToReadComponent } from './how-to-read.component'

@Component({
  selector: 'app-probe',
  imports: [RtHowToReadComponent],
  template: `
    <rt-how-to-read
      heading="Cómo leer esta página"
      [sentences]="['El número es la generación.', 'Un rombo es algo que pasó.']"
      [(open)]="open"
    />
  `,
})
class Probe {
  readonly open = signal(false)
}

describe('RtHowToReadComponent', () => {
  async function render(desktop = false) {
    if (desktop) {
      vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        getPropertyValue: () => '64rem',
      } as unknown as CSSStyleDeclaration)
      vi.stubGlobal('matchMedia', () => ({
        ...{ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() },
      }))
    }
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, list: host.querySelector('ul')! }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_on_a_phone_a_row_opens_and_closes_what_it_says', async () => {
    const { fixture, host, list } = await render()
    const row = host.querySelector('button')!
    expect(row.getAttribute('aria-controls')).toBe(list.id)
    expect([row.getAttribute('aria-expanded'), list.classList.contains('hidden')]).toEqual([
      ...['false', true],
    ])

    row.click()
    await fixture.whenStable()

    expect([row.getAttribute('aria-expanded'), list.classList.contains('hidden')]).toEqual([
      ...['true', false],
    ])
    expect(fixture.componentInstance.open()).toBe(true)
  })

  it('test_on_a_desktop_it_is_always_open_and_nothing_closes_it', async () => {
    const { host, list } = await render(true)

    expect(host.querySelector('button')).toBeNull()
    expect(list.classList.contains('hidden')).toBe(false)
    expect(host.querySelector('[role="heading"]')!.textContent).toContain('Cómo leer esta página')
    expect(list.querySelectorAll('li')).toHaveLength(2)
  })
})
