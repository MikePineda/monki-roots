import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { spokenText } from '../../../../testing/spoken-text'
import { RtFamilyFigureComponent } from './family-figure.component'
import type { FigureGroup, FigurePerson } from './figure-group'

const one = (id: string, relation: string, rest: Partial<FigurePerson> = {}): FigurePerson => ({
  ...{ id, name: id, relation, face: { initials: id[0] }, link: `/p/${id}` },
  ...rest,
})
const group = (id: string, label: string, ...people: FigurePerson[]): FigureGroup => ({
  ...{ id, label, people },
})

@Component({
  imports: [RtFamilyFigureComponent],
  template: `
    <rt-family-figure
      testId="family"
      [person]="{ name: 'Quimbo', face: { initials: 'Q' } }"
      [parents]="parents()"
      [coParents]="coParents()"
      [children]="children()"
    />
  `,
})
class Host {
  readonly parents = signal<FigureGroup | null>(
    group('parents', 'Sus papás', one('Yortu', 'tu abuelo'), one('Krellia', 'tu abuela'))
  )
  readonly coParents = signal<FigureGroup | null>(
    group('coParents', 'Tuvo hijos con', one('Quorina', 'tu mamá'))
  )
  readonly children = signal<FigureGroup | null>(
    group('children', 'Sus hijos', one('Zelpha', 'tú'), one('Tavrik', 'tu hermano'))
  )
}

describe('RtFamilyFigureComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] })
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const part = (id: string) => host.querySelector<HTMLElement>(`[data-testid="family.${id}"]`)
    const lines = (id: string) => part(id)?.querySelectorAll('[data-line]').length ?? 0
    /** What a voice says: what is only for the eye is left out. */
    const said = () => {
      const copy = host.cloneNode(true) as HTMLElement
      for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
      return spokenText(copy)
    }
    return { fixture, host, part, lines, said, page: fixture.componentInstance }
  }

  it('test_the_family_is_read_from_the_parents_down_with_what_each_one_is', async () => {
    const { host, said } = await render()

    expect(said()).toBe(
      'Sus papás Yortu, tu abuelo Krellia, tu abuela Quimbo Tuvo hijos con Quorina, tu mamá ' +
        'Sus hijos Zelpha, tú Tavrik, tu hermano'
    )
    expect([...host.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(
      ['Yortu', 'Krellia', 'Quorina', 'Zelpha', 'Tavrik'].map((id) => `/p/${id}`)
    )
    expect([...host.querySelectorAll('h3')].map(spokenText)).toEqual([
      ...['Sus papás', 'Tuvo hijos con', 'Sus hijos'],
    ])
  })

  it('test_every_face_has_its_name_and_its_relation_in_sight', async () => {
    const { host } = await render()

    for (const person of host.querySelectorAll('li')) {
      expect(person.querySelector('rt-face')).not.toBeNull()
      const seen = [...person.querySelectorAll('[data-part]')]
      expect(seen.map((part) => part.getAttribute('data-part'))).toEqual(['name', 'relation'])
      expect(seen.every((part) => spokenText(part) !== '')).toBe(true)
    }
  })

  it('test_the_person_of_the_page_has_the_ring_and_is_no_link', async () => {
    const { part } = await render()

    expect(part('person')!.querySelector('rt-face')!.className).toContain('outline-ink-1')
    expect(part('person')!.querySelector('a')).toBeNull()
  })

  it('test_a_group_without_anybody_is_not_there_and_draws_no_line', async () => {
    const { fixture, host, part, lines, page } = await render()
    expect(lines('person')).toBeGreaterThan(0)
    page.parents.set(null)
    page.coParents.set(null)
    page.children.set(null)
    await fixture.whenStable()

    expect([part('parents'), part('coParents'), part('children')]).toEqual([null, null, null])
    expect(host.querySelectorAll('[data-line]')).toHaveLength(0)
    expect(part('person')).not.toBeNull()
  })

  it('test_somebody_who_is_not_in_the_tree_keeps_their_place_and_leads_nowhere', async () => {
    const { fixture, part, page } = await render()
    const missing = one('Un familiar', 'tu papá', { face: { missing: true }, link: undefined })
    page.children.set(group('children', 'Sus hijos', missing))
    await fixture.whenStable()

    expect(part('children')!.querySelector('a')).toBeNull()
    expect(part('children')!.querySelector('.border-dashed')).not.toBeNull()
    expect(spokenText(part('children'))).toContain('Un familiar')
  })

  it('test_a_full_name_is_said_aloud_where_only_the_given_one_is_seen', async () => {
    const { fixture, part, said, page } = await render()
    page.parents.set(
      group('parents', 'Sus papás', one('Yortu', 'tu abuelo', { fullName: 'Yortu Glimworth' }))
    )
    await fixture.whenStable()

    expect(spokenText(part('parents')!.querySelector('[data-part="name"]'))).toBe('Yortu')
    expect(said()).toContain('Yortu Glimworth, tu abuelo')
  })
})
