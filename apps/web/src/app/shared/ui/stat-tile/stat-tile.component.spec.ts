import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtStatGroupComponent } from './stat-group.component'
import { RtStatTileComponent } from './stat-tile.component'

@Component({
  selector: 'app-probe',
  imports: [RtStatGroupComponent, RtStatTileComponent],
  template: `
    <dl rt-stat-group>
      <div rt-stat-tile size="hero" value="1,284" label="antepasados conocidos"></div>
      <div rt-stat-tile value="50 a. C." label="año más antiguo"></div>
    </dl>
    <dl rt-stat-group [even]="true" id="compared">
      <div rt-stat-tile value="12" label="Aurelio" detail="la más cercana" [branch]="1"></div>
    </dl>
  `,
})
class Probe {}

describe('RtStatTileComponent', () => {
  async function tiles() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('dl:first-of-type > div')]
  }

  it('test_a_tile_of_a_grandparent_has_its_marker_and_a_second_line', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const group = (fixture.nativeElement as HTMLElement).querySelector('#compared')!

    expect(group.classList.contains('grid')).toBe(true)
    expect(group.querySelector('dt rt-branch-marker')).not.toBeNull()
    // In the order they are heard: the label, the number, the second line.
    expect([...group.querySelectorAll('dt, dd')].map((one) => one.textContent?.trim())).toEqual([
      ...['Aurelio', '12', 'la más cercana'],
    ])
  })

  it('test_stat_tile_pairs_its_number_with_its_label', async () => {
    const pairs = (await tiles()).map((tile) => [
      tile.querySelector('dt')?.textContent?.trim(),
      tile.querySelector('dd')?.textContent?.trim(),
    ])

    expect(pairs).toEqual([
      ['antepasados conocidos', '1,284'],
      ['año más antiguo', '50 a. C.'],
    ])
  })

  it('test_stat_tile_never_breaks_a_number_or_a_bce_year', async () => {
    for (const tile of await tiles()) {
      expect(tile.querySelector('dd')?.classList.contains('whitespace-nowrap')).toBe(true)
    }
  })

  it('test_a_number_in_the_serif_never_asks_for_figures_of_one_width', async () => {
    // The serif has proportional figures only (DESIGN.md, errata 1): asking would do nothing.
    const tabular = (await tiles()).map((tile) =>
      tile.querySelector('dd')!.classList.contains('tabular-nums')
    )

    expect(tabular).toEqual([false, false])
  })

  it('test_hero_stat_tile_is_the_largest_number', async () => {
    const [hero, normal] = (await tiles()).map((tile) => tile.querySelector('dd')!.classList)

    expect(hero.contains('type-number-hero')).toBe(true)
    expect(normal.contains('type-number')).toBe(true)
  })
})
