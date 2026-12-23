import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtListComponent } from '../list/list.component'
import { RtListRowComponent } from './list-row.component'

@Component({
  selector: 'app-probe',
  imports: [RtListComponent, RtListRowComponent],
  template: `
    <ul rt-list>
      <li>
        <a
          rt-list-row
          href="#a"
          kind="person"
          heading="Aldara Montefrío"
          detail="1712–1780"
          trailing="68"
          [branch]="{ slot: 1, name: 'Aurelio' }"
        ></a>
      </li>
      <li><button rt-list-row type="button" heading="Mapa" icon="map"></button></li>
      <li><div rt-list-row heading="Países" trailing="9"></div></li>
    </ul>
  `,
})
class Probe {}

@Component({
  selector: 'app-choice-probe',
  imports: [RtListRowComponent],
  template: `
    <button rt-list-row type="button" heading="Aldara" action="Soy yo" [selected]="true"></button>
    <button rt-list-row type="button" heading="Benigno" action="Soy yo" [selected]="false"></button>
  `,
})
class ChoiceProbe {}

describe('RtListRowComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { host, rows: [...host.querySelectorAll('[rt-list-row]')] }
  }
  const chevron = (row: Element) => row.querySelector('use[href$="#chevron-right"]')

  it('test_list_row_shows_title_detail_and_trailing_value', async () => {
    const [person] = (await render()).rows

    expect(person.textContent).toContain('Aldara Montefrío')
    expect(person.textContent).toContain('1712–1780')
    expect(person.textContent).toContain('68')
  })

  it('test_list_row_uses_tabular_figures_for_its_numbers', async () => {
    const [person] = (await render()).rows
    const figures = [...person.querySelectorAll('.type-year')].map((el) => el.textContent?.trim())

    expect(figures).toEqual(['1712–1780', '68'])
  })

  it('test_people_use_the_serif_and_destinations_the_sans', async () => {
    const [person, destination] = (await render()).rows

    expect(person.querySelector('.type-name')?.textContent).toContain('Aldara')
    expect(destination.querySelector('.type-body-strong')?.textContent).toContain('Mapa')
  })

  it('test_only_a_row_that_can_be_tapped_has_a_chevron', async () => {
    const chevrons = (await render()).rows.map((row) => chevron(row) !== null)

    expect(chevrons).toEqual([true, true, false])
  })

  it('test_list_row_names_its_branch', async () => {
    const [person] = (await render()).rows

    expect(person.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Aurelio')
  })

  it('test_list_keeps_its_list_role_without_bullets', async () => {
    const { host } = await render()

    expect(host.querySelector('ul')?.getAttribute('role')).toBe('list')
  })
})

describe('RtListRowComponent, as a choice', () => {
  it('test_the_chosen_row_is_checked_and_the_others_say_what_they_do', async () => {
    const fixture = TestBed.createComponent(ChoiceProbe)
    await fixture.whenStable()
    const [chosen, other] = (fixture.nativeElement as HTMLElement).querySelectorAll('button')

    expect(chosen.getAttribute('aria-pressed')).toBe('true')
    expect(chosen.querySelector('use')?.getAttribute('href')).toContain('#check')
    expect(chosen.textContent).not.toContain('Soy yo')
    expect(other.getAttribute('aria-pressed')).toBe('false')
    expect(other.textContent).toContain('Soy yo')
    expect(other.querySelector('use')).toBeNull()
  })
})
