import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { spokenText } from '../../../../testing/spoken-text'
import type { FoundPerson, FoundSurname } from './search-answer'
import { RtSearchResultsComponent } from './search-results.component'

const person = (id: string, rest: Partial<FoundPerson> = {}): FoundPerson => ({
  ...{ id, name: `${id} Glimworth`, face: { initials: id[0] } },
  ...{ detail: '1920 · tu abuelo', link: `/p/${id}` },
  ...rest,
})

@Component({
  imports: [RtSearchResultsComponent],
  template: `
    <rt-search-results
      label="Personas encontradas"
      surnamesLabel="Apellidos encontrados"
      [beside]="beside()"
      [status]="status()"
      [people]="people()"
      [surnames]="surnames()"
      [allLabel]="allLabel()"
      [allLink]="allLink()"
      (all)="asked = asked + 1"
    >
      <p id="none">Nadie se llama así</p>
    </rt-search-results>
  `,
})
class Host {
  readonly status = signal('2 personas con «glim»')
  readonly people = signal([person('Yortu', { found: [[6, 10]] }), person('Krellia')])
  readonly surnames = signal<FoundSurname[]>([])
  readonly beside = signal(false)
  readonly allLabel = signal<string | undefined>(undefined)
  readonly allLink = signal<{ link: string } | undefined>(undefined)
  asked = 0
}

describe('RtSearchResultsComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const find = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    return { fixture, host, find, page: fixture.componentInstance }
  }

  it('test_in_a_page_the_surnames_are_a_column_with_its_name_after_the_people', async () => {
    const { fixture, host, find, page } = await render()
    page.surnames.set([{ surname: 'Glimworth', detail: 'Un apellido', link: '/s' }])
    await fixture.whenStable()
    expect(host.querySelector('rt-split')).toBeNull()

    page.beside.set(true)
    await fixture.whenStable()
    const row = find('search.surnameRow')!
    expect(row.closest('[data-part="side"]')).not.toBeNull()
    expect(host.querySelector('[data-part="main"] [role="status"]')).not.toBeNull()
    expect(host.querySelector('[data-part="side"] [role="heading"]')!.textContent!.trim()).toBe(
      'Apellidos encontrados'
    )
    expect([...host.querySelectorAll('a')].at(-1)).toBe(row)
  })

  it('test_the_answers_are_counted_aloud_and_listed_with_their_faces', async () => {
    const { host } = await render()

    expect(spokenText(host.querySelector('[role="status"]'))).toBe('2 personas con «glim»')
    const list = host.querySelector('[role="list"]')!
    expect(list.getAttribute('aria-label')).toBe('Personas encontradas')
    const rows = [...list.querySelectorAll('a')]
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/p/Yortu', '/p/Krellia'])
    expect(rows.every((row) => row.querySelector('rt-face') !== null)).toBe(true)
    expect(rows[1].textContent).toContain('1920 · tu abuelo')
  })

  it('test_the_letters_that_were_looked_for_are_underlined', async () => {
    const { host } = await render()

    expect([...host.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Glim'])
  })

  it('test_a_surname_with_the_word_comes_after_the_people_with_an_icon_of_its_own', async () => {
    const { fixture, find, host, page } = await render()
    expect(find('search.surnameRow')).toBeNull()
    page.surnames.set([
      { surname: 'Glimworth', detail: 'Un apellido · 5 antepasados', link: '/apellidos' },
    ])
    await fixture.whenStable()

    const row = find('search.surnameRow')!
    expect(spokenText(row)).toBe('Glimworth Un apellido · 5 antepasados')
    expect(row.getAttribute('href')).toBe('/apellidos')
    expect(row.querySelector('use')!.getAttribute('href')).toContain('signature')
    expect([...host.querySelectorAll('a')].at(-1)).toBe(row)
  })

  it('test_the_way_to_all_of_them_is_a_link_or_a_button_and_not_there_without_a_label', async () => {
    const { fixture, find, page } = await render()
    expect(find('search.all')).toBeNull()

    page.allLabel.set('Ver a las 12')
    await fixture.whenStable()
    expect(find('search.all')!.tagName).toBe('BUTTON')
    find('search.all')!.click()
    expect(page.asked).toBe(1)

    page.allLink.set({ link: '/buscar' })
    await fixture.whenStable()
    expect(find('search.all')!.getAttribute('href')).toBe('/buscar')
  })

  it('test_with_nobody_found_the_page_says_what_to_try_and_there_is_no_empty_list', async () => {
    const { fixture, host, page } = await render()
    expect(host.querySelector('#none')).toBeNull()
    page.people.set([])
    page.status.set('')
    await fixture.whenStable()

    expect(host.querySelector('#none')).not.toBeNull()
    expect(host.querySelector('[role="list"]')).toBeNull()
    // Waiting for its next words.
    expect(host.querySelector('[role="status"]')).not.toBeNull()
  })
})
