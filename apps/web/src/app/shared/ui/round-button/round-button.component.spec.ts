import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtRoundButtonComponent } from './round-button.component'

@Component({
  imports: [RtRoundButtonComponent],
  template: `
    <button rt-round-button type="button" icon="plus" label="Acercar"></button>
    <button
      rt-round-button
      type="button"
      icon="minus"
      label="Diez años antes"
      size="large"
    ></button>
    <button rt-round-button type="button" icon="minus" label="Alejar" disabled></button>
  `,
})
class Probe {}

describe('RtRoundButtonComponent', () => {
  async function buttons() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
  }

  it('test_a_round_button_is_a_circle_of_48_px_and_of_52_beside_the_largest_number', async () => {
    const [normal, large] = (await buttons()).map((button) => button.classList)

    expect(normal).toContain('rounded-full')
    expect(normal).toContain('size-12')
    expect(large).toContain('size-13')
  })

  it('test_a_round_button_has_one_icon_in_the_accent_inside_an_edge', async () => {
    const [button] = await buttons()

    expect(button.querySelectorAll('svg')).toHaveLength(1)
    expect(button.querySelector('use')?.getAttribute('href')).toMatch(/#plus$/)
    for (const name of ['text-accent', 'border', 'border-hairline-strong']) {
      expect(button.classList, name).toContain(name)
    }
  })

  it('test_a_round_button_says_what_it_does_to_whoever_cannot_see_its_icon', async () => {
    const [button] = await buttons()
    const icon = button.querySelector('svg')!

    expect(icon.getAttribute('role')).toBe('img')
    expect(icon.getAttribute('aria-label')).toBe('Acercar')
    expect(button.textContent.trim()).toBe('')
  })

  it('test_a_round_button_that_is_off_is_the_same_circle_in_quiet_ink', async () => {
    const disabled = (await buttons())[2]

    expect(disabled.disabled).toBe(true)
    expect(disabled.classList).toContain('disabled:text-ink-3')
    // A dashed circle is somebody who is not in the tree, never a control.
    expect(disabled.className).not.toMatch(/disabled:(border|bg)/)
  })
})
