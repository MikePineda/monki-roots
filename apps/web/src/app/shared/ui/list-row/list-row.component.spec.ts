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
      <li><a rt-list-row href="#b" kind="setting" heading="Ver el recorrido" icon="route"></a></li>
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

@Component({
  selector: 'app-wash-probe',
  imports: [RtListRowComponent],
  template: `
    <button rt-list-row type="button" heading="Buzón" pill="3 nuevos"></button>
    <button rt-list-row wash type="button" heading="¿Algo no cuadra?"></button>
  `,
})
class WashProbe {}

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

    expect(person.querySelector('.type-name-row')?.textContent).toContain('Aldara')
    expect(destination.querySelector('.type-body-strong')?.textContent).toContain('Mapa')
  })

  it('test_a_destination_has_its_icon_in_a_warm_circle_and_a_setting_a_bare_one', async () => {
    const [, destination, , setting] = (await render()).rows

    expect(destination.querySelector('rt-icon-circle use')!.getAttribute('href')).toMatch(/#map$/)
    expect(setting.querySelector('rt-icon-circle')).toBeNull()
    expect(setting.querySelector(':scope > rt-icon use')!.getAttribute('href')).toMatch(/#route$/)
    expect(setting.querySelector('.type-body-strong')?.textContent).toContain('Ver el recorrido')
  })

  it('test_a_row_is_at_least_64_px_tall_and_a_setting_56', async () => {
    const [person, destination, value, setting] = (await render()).rows.map((row) => row.classList)

    for (const row of [person, destination, value]) expect(row).toContain('min-h-(--row)')
    expect(setting).toContain('min-h-(--row-setting)')
    expect(setting).not.toContain('min-h-(--row)')
  })

  it('test_only_a_row_that_can_be_tapped_has_a_chevron', async () => {
    const chevrons = (await render()).rows.map((row) => chevron(row) !== null)

    expect(chevrons).toEqual([true, true, false, true])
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

@Component({
  selector: 'app-portrait-probe',
  imports: [RtListRowComponent],
  template: `
    <a rt-list-row href="#a" heading="Aldara" detail="1712" [portrait]="portrait"></a>
    <a rt-list-row href="#b" heading="Benigno" detail="1712"></a>
  `,
})
class PortraitProbe {
  readonly portrait = { src: '/faces/one.webp', width: 400, height: 500 }
}

describe('RtListRowComponent, with a portrait', () => {
  async function render() {
    const fixture = TestBed.createComponent(PortraitProbe)
    await fixture.whenStable()
    const rows = [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')]
    return { fixture, rows }
  }
  /** What the row shows, in its order. */
  const parts = (row: Element) => [...row.children].map(({ localName }) => localName)

  it('test_the_portrait_goes_after_the_text_so_every_name_begins_at_the_same_edge', async () => {
    const { rows } = await render()

    expect(rows.map(parts)).toEqual([
      ['span', 'rt-portrait', 'rt-icon'],
      ['span', 'rt-icon'],
    ])
    expect(rows[0].className).toBe(rows[1].className)
    // The name is next to it.
    expect(rows[0].querySelector('img')!.getAttribute('alt')).toBe('')
    expect(rows[0].querySelector('rt-portrait')!.className).toContain('--portrait-small')
  })

  it('test_a_portrait_that_fails_leaves_the_row_like_the_others', async () => {
    const { fixture, rows } = await render()
    rows[0].querySelector('img')!.dispatchEvent(new Event('error'))
    await fixture.whenStable()

    expect(rows[0].querySelector('img')).toBeNull()
    expect(rows[0].querySelector('rt-portrait')!.classList).toContain('hidden')
    expect(rows[0].querySelector('rt-portrait')!.classList).not.toContain('block')
  })

  it('test_a_row_says_in_words_how_many_wait_behind_it', async () => {
    const fixture = TestBed.createComponent(WashProbe)
    await fixture.whenStable()
    const [inbox, offer] = (fixture.nativeElement as HTMLElement).querySelectorAll('button')

    expect(inbox.querySelector('rt-state-pill')?.textContent?.trim()).toBe('3 nuevos')
    expect(offer.querySelector('rt-state-pill')).toBeNull()
  })

  it('test_an_offer_at_the_foot_of_a_page_stands_on_the_warm_wash', async () => {
    const fixture = TestBed.createComponent(WashProbe)
    await fixture.whenStable()
    const [inbox, offer] = (fixture.nativeElement as HTMLElement).querySelectorAll('button')

    expect(offer.classList).toContain('bg-warm-soft')
    expect(inbox.classList).not.toContain('bg-warm-soft')
  })
})
