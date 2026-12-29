import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtSectionLabelComponent } from './section-label.component'

@Component({
  imports: [RtSectionLabelComponent],
  template: `<h2 rt-section-label>¿Qué quieres saber?</h2>`,
})
class Probe {}

describe('RtSectionLabelComponent', () => {
  it('test_a_section_label_is_a_quiet_heading_just_inside_the_edge_of_its_card', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const label = (fixture.nativeElement as HTMLElement).querySelector('h2')!

    expect(label.textContent).toBe('¿Qué quieres saber?')
    for (const name of ['type-label', 'text-ink-2', 'px-1', 'wrap-anywhere']) {
      expect(label.classList, name).toContain(name)
    }
  })
})
