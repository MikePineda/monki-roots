import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtTableGroupComponent } from './table-group.component'
import { RtTablePersonComponent } from './table-person.component'
import { RtTableComponent } from './table.component'

@Component({
  imports: [RtTableComponent, RtTableGroupComponent, RtTablePersonComponent],
  template: `
    <table rt-table>
      <thead>
        <tr>
          <th scope="col">Persona</th>
          <th scope="col">Años</th>
        </tr>
      </thead>
      <tbody>
        <tr rt-table-group heading="Tus abuelos" detail="2/4" [columns]="2"></tr>
        <tr>
          <th scope="row">
            <a
              rt-table-person
              href="#a"
              name="Yortu Tarnáblix"
              [face]="{ initials: 'YT', branch: 1 }"
            ></a>
          </th>
          <td>1909–1973</td>
        </tr>
        <tr>
          <th scope="row">
            <a rt-table-person href="#b" name="Zorvan" detail="leyenda" [legendary]="true"></a>
          </th>
          <td>c. 1452</td>
        </tr>
      </tbody>
    </table>
    <table rt-table roomy></table>
  `,
})
class Probe {}

describe('RtTableComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return {
      table: host.querySelector('table')!,
      roomy: host.querySelectorAll('table')[1],
      group: host.querySelector('tr[rt-table-group]')!,
      people: [...host.querySelectorAll('a')],
    }
  }

  it('test_the_headings_are_captions_at_600_in_quiet_ink_over_a_strong_hairline', async () => {
    const { table } = await render()

    for (const rule of [
      ...['[&_thead]:[font:var(--type-caption)]', '[&_thead_th]:font-semibold'],
      ...['[&_thead]:text-ink-2', '[&_thead]:border-b', '[&_thead]:border-hairline-strong'],
    ]) {
      expect(table.classList, rule).toContain(rule)
    }
  })

  it('test_rows_are_parted_by_hairlines_and_the_last_one_ends_with_its_card', async () => {
    const { table } = await render()

    expect(table.classList).toContain('[&_tbody_tr]:border-b')
    expect(table.classList).toContain('[&_tbody_tr]:border-hairline')
    expect(table.classList).toContain('[&_tbody:last-child_tr:last-child]:border-b-0')
  })

  it('test_cells_break_anywhere_so_that_a_table_fits_a_phone', async () => {
    const { table } = await render()

    expect(table.classList).toContain('[&_:is(td,th)]:wrap-anywhere')
    expect(table.classList).toContain('w-full')
  })

  it('test_a_table_with_room_keeps_its_words_whole_on_a_desktop_and_no_other_does', async () => {
    const { table, roomy } = await render()

    expect(roomy.classList).toContain('desktop:[&_:is(td,th)]:wrap-break-word')
    expect(roomy.classList).toContain('w-full')
    expect(table.classList).not.toContain('desktop:[&_:is(td,th)]:wrap-break-word')
  })

  it('test_a_table_of_words_begins_every_column_at_the_left_and_one_of_figures_ends_them', async () => {
    const atTheRight = '[&_:is(td,th):not(:first-child)]:text-right'
    const fixture = TestBed.createComponent(RtTableComponent)
    await fixture.whenStable()
    const table = fixture.nativeElement as HTMLElement
    expect(table.classList).toContain(atTheRight)

    fixture.componentRef.setInput('words', true)
    await fixture.whenStable()
    expect(table.classList).not.toContain(atTheRight)
    expect(table.classList).toContain('[&_:is(td,th)]:text-left')
    expect(table.classList).toContain('desktop:[&_:is(td,th)]:wrap-break-word')
  })

  it('test_a_person_in_the_first_column_has_their_face_before_the_name', async () => {
    const [withFace, without] = (await render()).people

    expect(withFace.firstElementChild!.localName).toBe('rt-face')
    expect(withFace.querySelector('rt-face')!.classList).toContain('size-11')
    expect(withFace.querySelector('rt-face')!.textContent.trim()).toBe('YT')
    expect(withFace.querySelector('rt-face span')!.getAttribute('aria-hidden')).toBe('true')
    expect(withFace.querySelector('.type-name-row')!.textContent).toBe('Yortu Tarnáblix')
    expect(without.querySelector('rt-face')).toBeNull()
    expect(without.querySelector('.type-name-legendary')!.textContent).toBe('Zorvan')
  })

  it('test_a_group_of_rows_is_named_by_a_small_label_and_never_looks_like_a_person', async () => {
    const { group } = await render()
    const heading = group.querySelector('th')!

    expect(heading.getAttribute('scope')).toBe('rowgroup')
    expect(heading.getAttribute('colspan')).toBe('2')
    expect([...heading.querySelectorAll('span span')].map((part) => part.textContent)).toEqual([
      ...['Tus abuelos', '2/4'],
    ])
    expect(heading.querySelector('.type-label')!.textContent).toBe('Tus abuelos')
    expect(heading.innerHTML).not.toMatch(/type-name/)
    expect(group.classList).toContain('border-hairline-strong!')
  })
})
