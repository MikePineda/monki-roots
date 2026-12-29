import { TestBed } from '@angular/core/testing'
import { RtSwitchComponent } from './switch.component'

describe('rt-switch', () => {
  async function render(isOn: boolean) {
    const fixture = TestBed.createComponent(RtSwitchComponent)
    fixture.componentRef.setInput('label', 'Añadir el enlace')
    fixture.componentRef.setInput('checked', isOn)
    fixture.componentRef.setInput('testId', 'share.link')
    await fixture.whenStable()
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!
    return { fixture, button }
  }

  it('test_a_switch_says_what_it_does_and_whether_it_is_on', async () => {
    const { fixture, button } = await render(false)
    expect(button.getAttribute('role')).toBe('switch')
    expect(button.textContent).toContain('Añadir el enlace')
    expect(button.getAttribute('aria-checked')).toBe('false')
    expect(button.dataset['testid']).toBe('share.link')

    button.click()
    await fixture.whenStable()
    expect(button.getAttribute('aria-checked')).toBe('true')
    expect(fixture.componentInstance.checked()).toBe(true)
  })

  it('test_a_switch_does_not_rely_on_colour', async () => {
    const thumbOf = (button: HTMLElement) => button.querySelector('[data-thumb]')!.className
    const [off, on] = [(await render(false)).button, (await render(true)).button]

    expect(thumbOf(off)).not.toBe(thumbOf(on))
    expect(on.querySelector('rt-icon')).not.toBeNull()
    expect(off.querySelector('rt-icon')).toBeNull()
  })

  it('test_a_switch_is_a_whole_row_of_56_px_with_its_label_first', async () => {
    const { button } = await render(true)

    expect(button.classList).toContain('min-h-(--row-setting)')
    expect(button.classList).toContain('w-full')
    expect(button.firstElementChild!.textContent).toBe('Añadir el enlace')
    expect(button.lastElementChild!.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_on_has_the_side_of_the_thumb_its_tick_and_the_fill', async () => {
    const trackOf = (button: HTMLElement) => button.lastElementChild!.classList
    const [off, on] = [(await render(false)).button, (await render(true)).button]

    expect(trackOf(on)).toContain('justify-end')
    expect(trackOf(off)).toContain('justify-start')
    expect(trackOf(on)).toContain('bg-accent-fill')
    expect(trackOf(off)).not.toContain('bg-accent-fill')
  })
})
