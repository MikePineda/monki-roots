import { Component, signal } from '@angular/core'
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

@Component({
  selector: 'app-loading-probe',
  imports: [RtButtonComponent],
  template: `
    <form (submit)="submits.set(submits() + 1); $event.preventDefault()">
      <button
        rt-button
        type="submit"
        [loading]="loading()"
        loadingLabel="Abriendo…"
        (click)="clicks.set(clicks() + 1)"
      >
        Entrar
      </button>
    </form>
  `,
})
class LoadingProbe {
  readonly loading = signal(true)
  readonly clicks = signal(0)
  readonly submits = signal(0)
}

describe('RtButtonComponent', () => {
  async function buttons() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
  }

  async function loadingButton() {
    const fixture = TestBed.createComponent(LoadingProbe)
    await fixture.whenStable()
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!
    return { fixture, probe: fixture.componentInstance, button }
  }

  it('test_only_a_toggle_button_announces_a_pressed_state', async () => {
    const pressed = (await buttons()).map((button) => button.getAttribute('aria-pressed'))

    expect(pressed).toEqual([null, 'true', 'false'])
  })

  it('test_primary_and_pressed_buttons_use_the_accent', async () => {
    const [primary, pressed, quiet] = (await buttons()).map((button) => button.classList)

    expect(primary.contains('bg-accent-fill')).toBe(true)
    expect(pressed.contains('bg-accent-soft')).toBe(true)
    expect(quiet.contains('bg-accent-fill') || quiet.contains('bg-accent-soft')).toBe(false)
  })

  it('test_a_pressed_button_has_a_second_cue_besides_colour', async () => {
    const [, pressed, quiet] = await buttons()

    expect(pressed.classList.contains('line-selected')).toBe(true)
    expect(quiet.classList.contains('line-selected')).toBe(false)
  })

  it('test_a_loading_button_ignores_clicks_and_submits', async () => {
    const { probe, button } = await loadingButton()

    button.click()

    expect([probe.clicks(), probe.submits()]).toEqual([0, 0])
  })

  it('test_a_loading_button_keeps_focus_and_says_it_is_busy', async () => {
    const { fixture, button } = await loadingButton()
    document.body.append(fixture.nativeElement as HTMLElement)
    button.focus()

    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.textContent?.trim()).toBe('Abriendo…')
    ;(fixture.nativeElement as HTMLElement).remove()
  })

  it('test_a_button_works_again_after_loading', async () => {
    const { fixture, probe, button } = await loadingButton()
    probe.loading.set(false)
    await fixture.whenStable()

    button.click()

    expect(probe.clicks()).toBe(1)
    expect(button.hasAttribute('aria-busy')).toBe(false)
    expect(button.textContent?.trim()).toBe('Entrar')
  })
})
