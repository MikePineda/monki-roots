import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtListComponent } from '../list/list.component'
import { RtStatRowComponent } from './stat-row.component'

@Component({
  imports: [RtListComponent, RtStatRowComponent],
  template: `
    <ul rt-list>
      <li><div rt-stat-row label="El año más antiguo" value="137 a. C."></div></li>
      <li><a rt-stat-row href="#life" label="La vida más larga" value="85 años"></a></li>
    </ul>
  `,
})
class Probe {}

describe('RtStatRowComponent', () => {
  async function rows() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('[rt-stat-row]')]
  }

  it('test_a_measure_is_at_the_left_in_label_type_and_its_value_at_the_right_in_the_serif', async () => {
    const [row] = await rows()
    const [label, value] = [...row.children]

    expect(label.textContent).toBe('El año más antiguo')
    expect(label.classList).toContain('type-label')
    expect(value.textContent).toBe('137 a. C.')
    expect(value.classList).toContain('type-name')
    expect(value.classList).toContain('text-right')
  })

  it('test_a_long_measure_or_value_wraps_and_is_never_cut', async () => {
    for (const part of [...(await rows())[0].children]) {
      expect(part.classList).toContain('wrap-anywhere')
      expect(part.className).not.toMatch(/truncate|whitespace-nowrap/)
    }
  })

  it('test_only_a_row_that_leads_to_the_page_behind_the_fact_has_a_chevron', async () => {
    const chevrons = (await rows()).map(
      (row) => row.querySelector('use')?.getAttribute('href')?.split('#')[1]
    )

    expect(chevrons).toEqual([undefined, 'chevron-right'])
  })
})
