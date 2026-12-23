import type { FanPerson } from '../tree/ancestor_fan'
import { fanColouring } from './fan_colouring'
import type { FanColour } from './fan_address'
import type { FanPlace } from './fan_places'

const person = (id: string, facts: Partial<FanPerson> = {}) =>
  ({
    ...{ id, name: `${id} Glimworth`, givenName: id, living: false, birth: null, year: null },
    ...{ birthCountry: null, ageAtDeath: null, knownAncestors: 0 },
    ...facts,
  }) as FanPerson

const place = (position: number, someone: FanPerson) => {
  const generation = 31 - Math.clz32(position)
  const slot = generation < 2 ? null : (position >> (generation - 2)) - 3
  return { position, generation, slot, person: someone, repeated: false } as FanPlace
}

const colouring = (colour: FanColour, ...places: FanPlace[]) =>
  fanColouring([place(1, person('Zelpha')), ...places], 7, { colour, country: 0 }, 'es')

describe('fanColouring', () => {
  it('test_grandparents_with_the_same_given_name_are_told_apart_in_words', () => {
    const { legend, markAt } = colouring(
      'grandparent',
      place(4, person('Yortu', { name: 'Yortu Glimworth' })),
      place(5, person('Brisella')),
      place(6, person('Yortu', { id: 'other', name: 'Yortu Zandrobar' }))
    )

    expect(legend.map(({ label }) => label).slice(0, 3)).toEqual([
      ...['Yortu Glimworth', 'Brisella', 'Yortu Zandrobar'],
    ])
    expect(markAt(6).value).toBe('Yortu Zandrobar')
  })

  it('test_a_year_worked_out_from_the_family_is_about', () => {
    const year = { year: 1720, isEstimate: false }
    const { markAt } = colouring('century', place(2, person('Yortu', { year })))

    expect(markAt(2).short).toEqual(['c.\u00a0XVIII'])
    expect(markAt(2).value).toEqual({ key: 'fan.aboutCentury', params: { century: 'XVIII' } })
  })

  it('test_nothing_is_guessed_about_a_living_person', () => {
    const living = person('Yortu', { living: true, year: { year: 1960, isEstimate: true } })

    expect(colouring('century', place(2, living)).markAt(2).tone).toBe('blank')
    expect(colouring('longevity', place(2, living)).markAt(2).value).toMatchObject({
      key: 'fan.alive',
    })
  })

  it('test_ages_and_completeness_say_their_number', () => {
    const old = person('Yortu', {
      ageAtDeath: { years: 81, isEstimate: true },
      knownAncestors: 14,
    })

    expect(colouring('longevity', place(2, old)).markAt(2)).toMatchObject({
      tone: 'ramp-6',
      short: ['c.\u00a081'],
    })
    expect(colouring('completeness', place(2, old)).markAt(2)).toMatchObject({
      tone: 'ramp-6',
      short: ['14/14'],
    })
  })

  it('test_an_address_with_an_old_country_shows_the_first_one', () => {
    const places = [place(2, person('Yortu', { birthCountry: { code: 'MX', approximate: false } }))]
    const { legend } = fanColouring(places, 7, { colour: 'country', country: 5 }, 'es')

    expect(legend[0]).toMatchObject({ code: 'MX', selected: true, count: 1 })
  })
})
