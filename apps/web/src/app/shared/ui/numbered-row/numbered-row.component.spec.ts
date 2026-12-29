import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtNumberedRowComponent } from './numbered-row.component'

@Component({
  imports: [RtNumberedRowComponent],
  template: `
    <a
      rt-numbered-row
      href="#x"
      number="1"
      heading="Glim"
      detail="Zorvan"
      remark="as Glim Tarn"
      mark="again"
      [branch]="{ slot: 2, name: 'Brisella' }"
    ></a>
    <div rt-numbered-row number="2" heading="Nobody knows" [missing]="true"></div>
  `,
})
class Host {}

describe('RtNumberedRowComponent', () => {
  it('test_a_numbered_row_says_its_place_and_a_gap_does_not_look_like_a_name', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const [link, gap] = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
      '[rt-numbered-row]'
    )

    expect(link.textContent!.replace(/\s+/g, ' ')).toMatch(/1.*Glim.*Zorvan.*as Glim Tarn.*again/)
    expect(link.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Brisella')
    expect(link.querySelector('.type-name-row')?.textContent).toBe('Glim')
    expect(link.querySelector('rt-icon')).not.toBeNull()
    expect(gap.querySelector('.type-name-row')).toBeNull()
    expect(gap.querySelector('.type-body')?.textContent).toBe('Nobody knows')
    expect(gap.querySelector('rt-icon')).toBeNull()
  })
})
