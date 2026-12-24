import { TestBed } from '@angular/core/testing'
import { RtTableYearsComponent } from './table-years.component'

describe('RtTableYearsComponent', () => {
  it.each([
    ['1885–c.\u00a01968', '1885–c.\u00a01968'],
    ['n. 2001', 'n.\u00a02001'],
    ['50 a. C.–12', '50\u00a0a.\u00a0C.–12'],
    ['1931–2004 · vive', '1931–2004\u00a0· vive'],
  ])('test_%s_has_a_second_line_only_between_its_years', async (years, whole) => {
    const fixture = TestBed.createComponent(RtTableYearsComponent)
    fixture.componentRef.setInput('years', years)
    await fixture.whenStable()
    const cell = fixture.nativeElement as HTMLElement

    expect(cell.textContent).toBe(whole)
    expect(cell.classList).toContain('wrap-normal!')
  })
})
