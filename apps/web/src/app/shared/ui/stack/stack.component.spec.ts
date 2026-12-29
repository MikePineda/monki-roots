import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtStackComponent } from './stack.component'

@Component({
  imports: [RtStackComponent],
  template: `
    <rt-stack id="plain"><p>Mi gente</p></rt-stack>
    <rt-stack id="filling" fill><p>Mi gente</p></rt-stack>
  `,
})
class Host {}

describe('RtStackComponent', () => {
  it('test_a_stack_is_as_tall_as_its_content_unless_it_fills_what_its_frame_leaves', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const stack = (id: string) => (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)!

    // Inside `rt-app-frame`, whose page is a column: what fills it reaches the foot of the window.
    expect([...stack('plain').classList]).not.toContain('flex-1')
    expect([...stack('filling').classList]).toContain('flex-1')
  })
})
