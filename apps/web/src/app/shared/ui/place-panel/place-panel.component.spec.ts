import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPlacePanelComponent, type PanelPlace, type PlaceView } from './place-panel.component'

@Component({
  imports: [RtPlacePanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-place-panel
      label="Beside the map"
      [placeLabel]="place()?.name ?? 'Country'"
      listLabel="Every country"
      [place]="place()"
      nowhereHeading="No country yet"
      nowhereText="Tap one"
      [(view)]="view"
    >
      <p rtPanelPlace>Whoever was born there</p>
      <button rtPanelActions type="button">Close</button>
      <p rtPanelList>The list</p>
    </rt-place-panel>
  `,
})
class Side {
  readonly place = signal<PanelPlace | null>({ name: 'Glimland', lines: ['12 ancestors'] })
  readonly view = signal<PlaceView>('list')
}

describe('RtPlacePanel', () => {
  async function render(isDesktop: boolean) {
    document.documentElement.style.setProperty('--breakpoint-desktop', '64rem')
    vi.stubGlobal('matchMedia', (media: string) => ({
      ...{ media, matches: isDesktop },
      ...{ addEventListener: vi.fn(), removeEventListener: vi.fn() },
    }))
    const fixture = TestBed.createComponent(Side)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, side: fixture.componentInstance }
  }

  afterEach(() => {
    document.documentElement.removeAttribute('style')
    vi.unstubAllGlobals()
  })

  it('test_a_desktop_has_the_country_and_the_list_under_two_tabs', async () => {
    const { fixture, host, side } = await render(true)
    const tabs = [...host.querySelectorAll<HTMLElement>('[role="tab"]')]
    expect(tabs.map((tab) => tab.textContent.trim())).toEqual(['Glimland', 'Every country'])
    expect(host.textContent).toContain('The list')
    expect(host.textContent).not.toContain('Whoever was born there')

    side.view.set('place')
    await fixture.whenStable()
    expect(host.textContent).toContain('12 ancestors')
    expect(host.textContent).toContain('Whoever was born there')
    expect(host.textContent).not.toContain('The list')
  })

  it('test_without_a_country_the_tab_says_how_to_choose_one_and_offers_the_list', async () => {
    const { fixture, host, side } = await render(true)
    side.place.set(null)
    side.view.set('place')
    await fixture.whenStable()
    expect(host.querySelector('[data-testid="panel.nowhere"]')!.textContent).toContain('Tap one')

    host.querySelector<HTMLElement>('[data-testid="panel.seeList"]')!.click()
    await fixture.whenStable()
    expect(side.view()).toBe('list')
  })

  it('test_a_phone_has_no_tabs_and_the_country_stands_over_the_list', async () => {
    const { fixture, host, side } = await render(false)
    expect(host.querySelector('[role="tab"], [role="tabpanel"]')).toBeNull()
    const order = ['Glimland', '12 ancestors', 'Whoever was born there', 'Close', 'The list']
    const at = order.map((text) => host.textContent.indexOf(text))
    expect(at).not.toContain(-1)
    expect(at).toEqual([...at].sort((a, b) => a - b))

    side.place.set(null)
    await fixture.whenStable()
    expect(host.textContent.trim()).toBe('The list')
  })
})
