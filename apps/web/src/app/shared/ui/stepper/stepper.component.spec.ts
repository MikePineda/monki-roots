import { TestBed } from '@angular/core/testing'
import { RtStepperComponent } from './stepper.component'

describe('RtStepper', () => {
  it.each([
    [1, [true, false], [2]],
    [3, [false, false], [2, 4]],
    [7, [false, true], [6]],
  ])('test_from_%d_it_goes_one_by_one_between_its_ends', async (value, disabled, said) => {
    const fixture = TestBed.createComponent(RtStepperComponent)
    const inputs = { value, least: 1, most: 7, label: 'Generations', text: `${value} up` }
    for (const [name, one] of Object.entries({
      ...inputs,
      lessLabel: 'Fewer',
      moreLabel: 'More',
    })) {
      fixture.componentRef.setInput(name, one)
    }
    const values: number[] = []
    fixture.componentInstance.valueChange.subscribe((next) => values.push(next))
    await fixture.whenStable()
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
    for (const button of buttons) button.click()

    expect(buttons.map((button) => button.disabled)).toEqual(disabled)
    expect(values).toEqual(said)
    // At an end it is the same button in another ink, and not the empty box of who is unknown.
    for (const { className } of buttons) {
      expect(className).toContain('disabled:text-ink-3')
      expect(className).not.toMatch(/disabled:(border|bg)/)
    }
    // Two round buttons, each with a name, and the number in words between them.
    for (const { classList } of buttons) expect(classList).toContain('rounded-full')
    const names = buttons.map((button) => button.querySelector('svg')!.getAttribute('aria-label'))
    expect(names).toEqual(['Fewer', 'More'])
    const host = fixture.nativeElement as HTMLElement
    expect([...host.children].map(({ localName }) => localName)).toEqual([
      'button',
      'span',
      'button',
    ])
    expect(host.querySelector('span')!.textContent.trim()).toBe(`${value} up`)
  })
})
