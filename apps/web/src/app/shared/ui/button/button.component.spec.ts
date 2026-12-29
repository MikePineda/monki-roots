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
  selector: 'app-variant-probe',
  imports: [RtButtonComponent],
  template: `
    <button rt-button type="button">quiet</button>
    <button rt-button type="button" variant="step">step</button>
    <button rt-button type="button" variant="text">text</button>
    <button rt-button type="button" variant="icon">icon</button>
  `,
})
class VariantProbe {}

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

  async function variants() {
    const fixture = TestBed.createComponent(VariantProbe)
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

  it('test_only_the_filled_button_has_the_fill_of_the_accent', async () => {
    const [primary, pressed, off] = (await buttons()).map((button) => button.classList)

    expect(primary.contains('bg-accent-fill')).toBe(true)
    expect(primary.contains('text-on-accent')).toBe(true)
    expect(pressed.contains('bg-accent-fill') || off.contains('bg-accent-fill')).toBe(false)
  })

  it('test_a_toggle_that_is_on_is_filled_with_ink_and_one_that_is_off_is_not', async () => {
    const [, pressed, off] = (await buttons()).map((button) => button.classList)

    expect(pressed.contains('bg-ink-1')).toBe(true)
    expect(pressed.contains('text-surface-0')).toBe(true)
    expect(off.contains('bg-ink-1')).toBe(false)
    expect(off.contains('text-ink-1')).toBe(true)
    // Red is for what leads somewhere: a choice that is not taken is in ink.
    expect(off.contains('text-accent')).toBe(false)
  })

  it('test_every_button_is_fully_round', async () => {
    for (const button of [...(await buttons()), ...(await variants())]) {
      expect(button.classList.contains('rounded-full'), button.textContent).toBe(true)
    }
  })

  it('test_a_filled_and_a_quiet_button_are_as_tall_as_a_field_and_a_text_button_as_a_target', async () => {
    const [quiet, step, text, icon] = (await variants()).map((button) => button.classList)
    const [primary] = (await buttons()).map((button) => button.classList)

    for (const tall of [primary, quiet, step, icon]) {
      expect(tall.contains('min-h-(--control)')).toBe(true)
    }
    expect(text.contains('min-h-(--target)')).toBe(true)
    expect(text.contains('min-h-(--control)')).toBe(false)
  })

  it('test_a_quiet_button_is_paper_with_an_edge_and_its_words_in_the_accent', async () => {
    const [quiet] = (await variants()).map((button) => button.classList)

    for (const name of ['border', 'border-hairline-strong', 'bg-surface-0', 'text-accent']) {
      expect(quiet.contains(name), name).toBe(true)
    }
  })

  it('test_a_text_button_is_words_in_the_accent_at_600_without_an_edge', async () => {
    const [, , text] = (await variants()).map((button) => button.classList)

    for (const name of ['type-label', 'text-accent', 'border-transparent']) {
      expect(text.contains(name), name).toBe(true)
    }
  })

  it('test_a_button_that_cannot_be_pressed_has_a_dashed_edge_and_quiet_ink', async () => {
    const [quiet] = (await variants()).map((button) => button.classList)

    expect(quiet.contains('disabled:border-dashed')).toBe(true)
    expect(quiet.contains('disabled:text-ink-3')).toBe(true)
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
