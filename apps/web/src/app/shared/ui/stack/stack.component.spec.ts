import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtStackComponent } from './stack.component'

@Component({
  imports: [RtStackComponent],
  template: `
    <rt-stack id="plain"><p>Mi gente</p></rt-stack>
    <rt-stack id="filling" fill><p>Mi gente</p></rt-stack>
    <rt-stack id="roomy" direction="row-from-desktop"
      ><p>Tema</p>
      <p>Idioma</p></rt-stack
    >
    <rt-stack id="phone" shown="phone"><p>Tema</p></rt-stack>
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
    // And so does the page that a router outlet puts in it.
    expect([...stack('filling').classList]).toContain('[&>router-outlet+*]:flex-1')
  })

  it('test_a_row_from_a_desktop_on_is_a_column_on_a_phone_where_a_row_would_squeeze', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const { classList } = (fixture.nativeElement as HTMLElement).querySelector('#roomy')!

    expect([...classList]).toEqual(expect.arrayContaining(['flex-col', 'desktop:flex-row']))
    expect([...classList]).not.toContain('flex-row')
  })

  it('test_a_stack_for_a_phone_is_away_where_something_beside_it_says_the_same', async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const stack = (id: string) => (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)!

    expect(stack('phone').classList).toContain('desktop:hidden')
    expect(stack('plain').classList).not.toContain('desktop:hidden')
  })
})
