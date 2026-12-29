import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtActionRowComponent } from './action-row.component'

@Component({
  imports: [RtActionRowComponent],
  template: `
    <rt-action-row icon="link" heading="Enlace de hoy" detail="Nadie ha entrado.">
      <button type="button">Retirar</button>
    </rt-action-row>
  `,
})
class Probe {}

describe('RtActionRowComponent', () => {
  it('test_the_row_says_what_it_is_and_only_its_button_is_a_target', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const row = host.querySelector('rt-action-row')!

    expect([...row.querySelectorAll('p')].map((line) => line.textContent)).toEqual([
      ...['Enlace de hoy', 'Nadie ha entrado.'],
    ])
    expect(host.querySelectorAll('a, button, [tabindex]')).toHaveLength(1)
    expect(row.querySelector('rt-icon-circle')).not.toBeNull()
  })

  it('test_what_does_not_fit_beside_its_button_goes_over_it_with_its_words_whole', async () => {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const row = (fixture.nativeElement as HTMLElement).querySelector('rt-action-row')!

    expect(row.classList).toContain('flex-wrap')
    expect(row.querySelector('p')!.classList).toContain('wrap-break-word')
  })
})
