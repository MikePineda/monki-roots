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

  it('test_with_very_large_text_the_heading_takes_a_smaller_step_so_that_a_name_stays_whole', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const heading = (fixture.nativeElement as HTMLElement).querySelector('[role="heading"]')!

    expect(heading.classList).toContain('type-title')
    expect(heading.classList).toContain('@max-words:[--type-title:var(--type-name)]')
    expect(heading.parentElement!.classList).toContain('@container')
  })

  it('test_empty_state_is_a_calm_card_with_its_icon_in_a_warm_circle', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const card = (fixture.nativeElement as HTMLElement).querySelector('rt-empty-state')!

    expect(card.classList).toContain('bg-surface-1')
    expect(card.classList).toContain('rounded-md')
    expect(card.className).not.toMatch(/\bborder/)
    expect(card.firstElementChild!.localName).toBe('rt-icon-circle')
    expect(card.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(card.outerHTML).not.toContain('accent')
  })
})
