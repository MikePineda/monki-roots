import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPanelComponent } from './panel.component'

@Component({
  imports: [RtPanelComponent],
  template: `
    <rt-panel heading="Dato del día" [level]="3">
      <button type="button" rtPanelAction>Otro dato</button>
      <p>Zorvan tuvo 11 hijos.</p>
    </rt-panel>
  `,
})
class Host {}

describe('RtPanelComponent', () => {
  it('test_a_panel_is_named_by_its_heading_and_holds_an_action', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const panel = (fixture.nativeElement as HTMLElement).querySelector('rt-panel')!
    const heading = panel.querySelector('[role="heading"]')!

    expect(panel.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.textContent?.trim()).toBe('Dato del día')
    expect(heading.getAttribute('aria-level')).toBe('3')
    expect(heading.parentElement?.querySelector('button')?.textContent).toBe('Otro dato')
    expect(panel.querySelector('p')?.textContent).toBe('Zorvan tuvo 11 hijos.')
  })

  it('test_a_panel_is_a_card_filled_and_soft_without_an_edge', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const panel = (fixture.nativeElement as HTMLElement).querySelector('rt-panel')!

    expect(panel.classList).toContain('bg-surface-1')
    expect(panel.classList).toContain('rounded-md')
    expect(panel.className).not.toMatch(/\bborder/)
  })
})
