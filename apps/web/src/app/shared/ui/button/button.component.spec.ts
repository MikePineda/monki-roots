import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtButtonComponent } from './button.component'

@Component({
  selector: 'app-probe',
  imports: [RtButtonComponent],
  template: `
    <button rt-button type="button" variant="primary">a</button>
    <button rt-button type="button" [pressed]="true">b</button>
    <button rt-button type="button" [pressed]="false">c</button>
  `,
})
class Probe {}

describe('RtButtonComponent', () => {
  async function buttons() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
  }

  it('test_only_a_toggle_button_announces_a_pressed_state', async () => {
    const pressed = (await buttons()).map((button) => button.getAttribute('aria-pressed'))

    expect(pressed).toEqual([null, 'true', 'false'])
  })

  it('test_primary_and_pressed_buttons_use_the_accent', async () => {
    const accent = (await buttons()).map((button) => button.classList.contains('bg-accent'))

    expect(accent).toEqual([true, true, false])
  })
})
