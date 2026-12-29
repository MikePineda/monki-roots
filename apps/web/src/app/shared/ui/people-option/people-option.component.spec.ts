import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { spokenText } from '../../../../testing/spoken-text'
import { RtPeopleOptionComponent } from './people-option.component'

@Component({
  imports: [RtPeopleOptionComponent],
  template: `
    <button
      rt-people-option
      type="button"
      heading="Zorbel Tarnáblix"
      names="Yortu y Krellia"
      detail="Papás de Quimbo"
      [faces]="[{ initials: 'ZT' }, { initials: 'MS' }]"
      [found]="[[7, 16]]"
    ></button>
    <div rt-people-option heading="Zorbel" [faces]="[{ initials: 'ZT' }]"></div>
  `,
})
class Host {}

describe('rt-people-option', () => {
  async function draw() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { button: host.querySelector('button')!, chosen: host.querySelector('div')! }
  }

  it('test_a_couple_is_two_faces_and_their_names_say_who_they_are', async () => {
    const { button } = await draw()

    expect(button.querySelectorAll('rt-face')).toHaveLength(2)
    expect(button.querySelectorAll('[role="img"]')).toHaveLength(0)
    expect(spokenText(button)).toContain('Yortu y Krellia Papás de Quimbo')
  })

  it('test_what_was_typed_is_underlined_and_keeps_its_colour', async () => {
    const mark = (await draw()).button.querySelector('mark')!

    expect(mark.textContent).toBe('Tarnáblix')
    expect(mark.className).toContain('underline')
    expect(mark.className).toContain('text-inherit')
  })

  it('test_who_was_chosen_is_nothing_to_press', async () => {
    const { button, chosen } = await draw()

    expect(button.querySelector('rt-icon')).not.toBeNull()
    expect(chosen.querySelector('rt-icon')).toBeNull()
    expect(chosen.className).not.toContain('cursor-pointer')
  })
})
