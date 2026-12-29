import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtOptionGroupComponent } from './option-group.component'
import { RtOptionComponent } from './option.component'

@Component({
  imports: [RtOptionComponent, RtOptionGroupComponent],
  template: `
    <rt-option-group>
      <button rt-option type="button" heading="Es mi papá"></button>
      <button
        rt-option
        type="button"
        heading="Soy yo"
        detail="Yo soy Zorbel."
        [face]="{ initials: 'ZT' }"
        [selected]="true"
      ></button>
      <a rt-option href="#look" heading="Solo quiero mirar" icon="eye" [selected]="false"></a>
    </rt-option-group>
    <rt-option-group label="¿Por quién es nieto de Zorbel?" [columns]="2">
      <button
        rt-option
        type="button"
        size="short"
        heading="Por su papá"
        [selected]="false"
      ></button>
      <button rt-option type="button" size="short" heading="Por su mamá" [selected]="true"></button>
    </rt-option-group>
  `,
})
class Probe {}

describe('RtOptionComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return {
      options: [...host.querySelectorAll('[rt-option]')],
      groups: [...host.querySelectorAll('rt-option-group')],
    }
  }
  const icons = (option: Element) =>
    [...option.querySelectorAll(':scope > rt-icon use')].map(
      (use) => use.getAttribute('href')!.split('#')[1]
    )

  it('test_an_answer_is_a_whole_row_that_is_its_own_soft_card', async () => {
    const [answer] = (await render()).options

    for (const name of ['min-h-(--row)', 'w-full', 'rounded-md', 'bg-surface-1']) {
      expect(answer.classList, name).toContain(name)
    }
    expect(answer.querySelector('.type-body-strong')!.textContent).toBe('Es mi papá')
  })

  it('test_an_answer_ends_in_a_chevron_until_it_is_the_chosen_one', async () => {
    const [plain, chosen, other] = (await render()).options

    expect([plain, chosen, other].map(icons)).toEqual([
      ['chevron-right'],
      ['check'],
      ['chevron-right'],
    ])
    expect(plain.hasAttribute('aria-pressed')).toBe(false)
    expect(chosen.getAttribute('aria-pressed')).toBe('true')
    expect(other.getAttribute('aria-pressed')).toBe('false')
  })

  it('test_the_chosen_answer_has_a_wash_an_edge_in_the_accent_and_a_check', async () => {
    const [plain, chosen] = (await render()).options

    for (const cue of ['bg-accent-soft', 'border-accent']) {
      expect(chosen.classList, cue).toContain(cue)
      expect(plain.classList, cue).not.toContain(cue)
    }
    // The edge is 2px on both, so nothing moves when one is chosen.
    expect(chosen.classList).toContain('border-2')
    expect(plain.classList).toContain('border-2')
    expect(plain.classList).toContain('border-transparent')
  })

  it('test_an_answer_can_begin_with_a_face_or_an_icon_circle_and_have_a_second_line', async () => {
    const [plain, withFace, withIcon] = (await render()).options

    expect(plain.firstElementChild!.localName).toBe('span')
    expect(withFace.firstElementChild!.localName).toBe('rt-face')
    expect(withFace.querySelector('rt-face')!.textContent.trim()).toBe('ZT')
    expect(withFace.querySelector('.type-year')!.textContent.trim()).toBe('Yo soy Zorbel.')
    expect(withIcon.firstElementChild!.localName).toBe('rt-icon-circle')
  })

  it('test_two_short_answers_stand_side_by_side_in_equal_columns_as_tall_as_a_button', async () => {
    const { options, groups } = await render()
    const [, , , off, on] = options

    // Two columns that become one where a word would not fit: `J26` measures it at 200 %.
    expect(groups[1].className).toMatch(/grid-cols-\[repeat\(auto-fit,.*50%/)
    expect(groups[0].classList).toContain('grid-cols-1')
    for (const short of [off, on]) expect(short.classList).toContain('min-h-(--control)')
    expect(icons(off)).toEqual([])
    expect(icons(on)).toEqual(['check'])
    expect(on.classList).toContain('border-accent')
  })

  it('test_answers_are_8_px_apart_and_their_group_can_be_named_by_the_question', async () => {
    const [plain, named] = (await render()).groups

    expect(plain.classList).toContain('gap-2')
    expect(plain.hasAttribute('role')).toBe(false)
    expect(named.getAttribute('role')).toBe('group')
    expect(named.getAttribute('aria-label')).toBe('¿Por quién es nieto de Zorbel?')
  })
})
