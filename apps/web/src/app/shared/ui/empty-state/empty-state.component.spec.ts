import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtEmptyStateComponent } from './empty-state.component'

@Component({
  selector: 'app-probe',
  imports: [RtEmptyStateComponent],
  template: `
    <rt-empty-state [level]="4" heading="Aquí se acaba lo que sabemos" text="Nadie los encontró.">
      <button type="button">Volver</button>
    </rt-empty-state>
  `,
})
class Probe {}

describe('RtEmptyStateComponent', () => {
  it('test_empty_state_says_what_is_missing_and_offers_a_way_on', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const heading = host.querySelector('[role="heading"]')!

    expect(heading.textContent?.trim()).toBe('Aquí se acaba lo que sabemos')
    expect(heading.getAttribute('aria-level')).toBe('4')
    expect(host.textContent).toContain('Nadie los encontró.')
    expect(host.querySelector('button')?.textContent).toBe('Volver')
  })
})
