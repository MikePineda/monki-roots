import { TestBed } from '@angular/core/testing'
import { RtLegendMarkerComponent } from './legend-marker.component'

describe('RtLegendMarkerComponent', () => {
  it('test_legend_marker_explains_itself_to_every_reader', async () => {
    const fixture = TestBed.createComponent(RtLegendMarkerComponent)
    fixture.componentRef.setInput('heading', 'Aquí empieza la leyenda')
    fixture.componentRef.setInput('text', 'Antes de 1500 o sin fechas.')
    await fixture.whenStable()
    const note = fixture.nativeElement as HTMLElement
    const byId = (attribute: string) =>
      note.querySelector(`#${note.getAttribute(attribute)}`)?.textContent?.trim()

    expect(note.getAttribute('role')).toBe('note')
    expect(byId('aria-labelledby')).toBe('Aquí empieza la leyenda')
    expect(byId('aria-describedby')).toBe('Antes de 1500 o sin fechas.')
    expect(note.classList.contains('rule-double')).toBe(true)
  })
})
