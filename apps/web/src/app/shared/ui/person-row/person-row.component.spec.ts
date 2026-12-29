import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtListComponent } from '../list/list.component'
import { RtPersonRowComponent } from './person-row.component'

@Component({
  imports: [RtListComponent, RtPersonRowComponent],
  template: `
    <ul rt-list>
      <li>
        <a
          rt-person-row
          href="#a"
          name="Krellia van der Krell Vexlantis"
          detail="1931–c. 1974 · tu abuela"
          [face]="{ portrait }"
          [branch]="{ slot: 2, name: 'Krellia' }"
          [found]="[[16, 21]]"
        ></a>
      </li>
      <li>
        <a
          rt-person-row
          href="#b"
          name="Yortu Tarnáblix"
          detail="1909–1973"
          note="Es a quien elegiste"
          remark="No conocemos a sus papás"
          [face]="{ initials: 'YT', branch: 1 }"
        ></a>
      </li>
      <li>
        <div
          rt-person-row
          name="Zorvan de Monteniebla"
          [face]="{ initials: 'ZM' }"
          [legendary]="true"
        ></div>
      </li>
      <li>
        <button
          rt-person-row
          type="button"
          name="Quimbo"
          action="Soy yo"
          [face]="{ initials: 'Q' }"
          [selected]="false"
        ></button>
      </li>
      <li>
        <button
          rt-person-row
          type="button"
          name="Zorbel"
          action="Soy yo"
          [face]="{ initials: 'Z' }"
          [selected]="true"
        ></button>
      </li>
    </ul>
  `,
})
class Probe {
  readonly portrait = { src: '/faces/one.webp', width: 400, height: 500 }
}

describe('RtPersonRowComponent', () => {
  async function rows() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('[rt-person-row]')]
  }
  const icon = (row: Element) =>
    row.querySelector(':scope > rt-icon use')?.getAttribute('href')?.split('#')[1]

  it('test_the_face_comes_first_so_every_name_begins_at_the_same_edge', async () => {
    for (const row of await rows()) {
      expect(row.firstElementChild!.localName).toBe('rt-face')
      expect(row.firstElementChild!.classList).toContain('size-11')
    }
  })

  it('test_everybody_has_a_face_the_portrait_or_the_initials_on_their_tint', async () => {
    const [portrayed, known] = await rows()

    expect(portrayed.querySelector('img')!.getAttribute('src')).toBe('/faces/one.webp')
    expect(known.querySelector('rt-face')!.textContent.trim()).toBe('YT')
    expect(known.querySelector('rt-face span')!.classList).toContain('bg-branch-1-soft')
  })

  it('test_beside_the_name_the_face_says_nothing_twice', async () => {
    const [portrayed, known] = await rows()

    expect(portrayed.querySelector('img')!.getAttribute('alt')).toBe('')
    expect(known.querySelector('rt-face span')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_the_whole_name_is_in_the_serif_of_a_row_and_one_line_follows_in_year_type', async () => {
    const [person] = await rows()

    expect(person.querySelector('.type-name-row')!.textContent.trim()).toBe(
      'Krellia van der Krell Vexlantis'
    )
    expect(person.querySelector('.type-year')!.textContent.trim()).toBe('1931–c. 1974 · tu abuela')
    expect(person.querySelector('.type-name-row')!.classList).toContain('wrap-break-word')
    expect(person.innerHTML).not.toMatch(/truncate|line-clamp|text-ellipsis/)
  })

  it('test_a_note_is_noticed_and_a_remark_stays_quiet_under_it', async () => {
    const [plain, known] = await rows()

    expect(known.querySelector('.type-label')!.textContent.trim()).toBe('Es a quien elegiste')
    expect(known.querySelector('.type-caption')!.textContent.trim()).toBe(
      'No conocemos a sus papás'
    )
    expect(plain.querySelector('.type-caption')).toBeNull()
  })

  it('test_the_marker_of_the_branch_stands_before_the_years_with_its_name', async () => {
    const [person, other] = await rows()
    const line = person.querySelector('.type-year')!

    expect(line.firstElementChild!.localName).toBe('rt-branch-marker')
    expect(line.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Krellia')
    expect(other.querySelector('rt-branch-marker')).toBeNull()
  })

  it('test_a_found_word_is_underlined_in_the_name_and_never_coloured', async () => {
    const [person, other] = await rows()
    const marks = [...person.querySelectorAll('mark')]

    expect(marks.map((mark) => mark.textContent)).toEqual(['Krell'])
    for (const name of ['underline', 'decoration-2', 'bg-transparent', 'text-inherit']) {
      expect(marks[0].classList, name).toContain(name)
    }
    expect(marks[0].className).not.toContain('accent')
    expect(other.querySelector('mark')).toBeNull()
  })

  it('test_a_name_past_the_legendary_line_is_in_italics_and_quiet_ink', async () => {
    const legendary = (await rows())[2].querySelector('.type-name-legendary')!

    expect(legendary.textContent.trim()).toBe('Zorvan de Monteniebla')
    expect(legendary.classList).toContain('text-ink-2')
  })

  it('test_only_a_row_that_can_be_tapped_has_a_chevron_in_the_accent', async () => {
    const all = await rows()

    expect(all.map(icon)).toEqual(['chevron-right', 'chevron-right', undefined, undefined, 'check'])
    expect(all[0].querySelector(':scope > rt-icon')!.classList).toContain('text-accent')
    expect(all[0].classList).toContain('min-h-(--row)')
  })

  it('test_as_a_choice_among_people_the_row_says_what_it_does_and_checks_the_one_taken', async () => {
    const [, , , other, chosen] = await rows()

    expect(other.getAttribute('aria-pressed')).toBe('false')
    expect(other.querySelector(':scope > .text-accent')!.textContent).toBe('Soy yo')
    expect(chosen.getAttribute('aria-pressed')).toBe('true')
    expect(chosen.classList).toContain('bg-accent-soft')
    expect(chosen.textContent).not.toContain('Soy yo')
  })

  it('test_the_wash_of_the_one_taken_has_room_for_the_ring_around_their_face', async () => {
    const [link, , , other, chosen] = await rows()

    // Both choices are set in by the same 8px, so that their names stay at one edge.
    for (const choice of [other, chosen]) {
      expect(choice.classList).toContain('px-2')
      expect(choice.classList).toContain('rounded-sm')
    }
    expect(link.classList).not.toContain('px-2')
  })
})
