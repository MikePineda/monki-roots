import { redactLiving, type TreeData } from '@monkiroots/shared'
import {
  smallEvent,
  smallPlaces,
  smallTree,
  type SmallTreePerson,
} from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from '../tree/annotated_tree'
import { surnameCarriersPage } from './surname_carriers_page'
import { surnameOrder } from './surname_order'
import { surnameRanking } from './surname_ranking'
import { surnameThreads } from './surname_threads'

/** Everybody but the oldest is living, and the snapshot dates them all. */
const mostlyLiving = (): TreeData =>
  smallTree({
    me: { surname: 'Glim', father: 'dad', mother: 'mum', living: true, born: 1990 },
    dad: { surname: 'Glim', father: 'grandpa', living: true, born: 1960 },
    grandpa: { surname: 'Glim', living: true, born: 1931, father: 'founder' },
    founder: { surname: 'Glim', born: 1890, died: 1950 },
    mum: { surname: 'Tarn', father: 'mumsDad', living: true, born: 1962 },
    mumsDad: { surname: 'Fizz', living: true, born: 1933 },
  })

describe('the surnames of a viewer', () => {
  it('test_an_unknown_position_says_whose_surname_it_would_be', () => {
    const { surnames, ...level } = surnameOrder(annotateTree(fictionalFamily()), 'root', 2)

    // Nobody recorded one grandmother: a gap that somebody of the family may fill.
    expect(level).toEqual({ level: 2, positions: 4, known: 3, distinct: 3, hasGapsToFill: true })
    expect(surnames.map(({ surname, branch }) => [surname, branch])).toEqual([
      ['Glimworth', 'fathersFather'],
      ['Ñandrél', 'mothersFather'],
      ['Skrindle', 'fathersMother'],
      [null, 'mothersMother'],
    ])
    expect(surnames[3]).toMatchObject({ missing: 'person', person: null })
    expect(surnames[3].kinship.es).toBe('abuela')
  })

  it('test_a_hidden_surname_is_not_called_unrecorded', () => {
    const tree = annotateTree(redactLiving(mostlyLiving(), 'hidden'))
    const [father] = surnameOrder(tree, 'me', 1).surnames
    expect(father).toMatchObject({ surname: null, missing: 'living', person: { living: true } })

    const threads = surnameThreads(tree, 'me')
    expect(threads.find(({ owner }) => owner === 'viewer')?.missing).toBe('living')
    const family = smallTree({
      me: { surname: 'Glim', father: 'dad', born: 1990, died: 2010 },
      dad: { surname: 'Glim', living: true },
    })
    const [own] = surnameThreads(annotateTree(redactLiving(family, 'hidden')), 'me')
    expect(own.stop).toMatchObject({ reason: 'living_father', father: { id: 'dad' } })
  })

  it('test_no_answer_about_surnames_dates_the_living_whatever_the_policy', () => {
    const tree = annotateTree(mostlyLiving())
    const threads = surnameThreads(tree, 'me')

    expect(threads[0].steps.map(({ year }) => year?.year ?? null)).toEqual([null, null, null, 1890])
    expect(threads.find(({ owner }) => owner === 'mothersFather')).toMatchObject({
      earliestYear: null,
      isLastDated: false,
    })
    const { rows } = surnameRanking(tree, 'me', null, 0)
    // Only the founder is dated: the twentieth century is that of the living.
    expect(rows.map(({ surname, centuries }) => [surname, centuries])).toEqual([
      ['Glim', { from: 19, to: 19 }],
      ['Tarn', null],
      ['Fizz', null],
    ])
    const page = surnameCarriersPage(tree, 'me', 'glim', 0)!
    // The most common of the three, and three of them in a row.
    expect([page.rank, page.longestThread]).toEqual([1, 3])
    const carriers = page.rows
    expect(carriers.map(({ id, year }) => [id, year?.year ?? null])).toEqual([
      ['dad', null],
      ['grandpa', null],
      ['founder', 1890],
    ])
    // The same family without anybody living has those years.
    const dead = mostlyLiving()
    for (const person of dead.persons) person.living = false
    expect(surnameRanking(annotateTree(dead), 'me', null, 0).rows[0].centuries).toEqual({
      from: 19,
      to: 20,
    })
  })

  it('test_the_country_of_a_surname_is_that_of_its_dead', () => {
    const born = (formal: string, country: string) => smallEvent(formal, country)
    const countriesOf = (living: boolean) => {
      const family = smallTree(
        {
          me: { father: 'dad', mother: 'mum' },
          dad: { surname: 'Glim', father: 'grandpa', living, born: born('+1960', 'XA') },
          mum: { surname: 'Tarn', living, born: born('+1961', 'XA') },
          grandpa: { surname: 'Glim', father: 'founder', living, born: born('+1931', 'XA') },
          founder: { surname: 'Glim', father: 'first', born: born('+1890', 'XB') },
          first: { surname: 'Glim', born: born('+1850', 'XC?') },
        },
        { places: smallPlaces('XA', 'XB', 'XC?') }
      )
      const { rows } = surnameRanking(annotateTree(family), 'me', null, 0)
      return rows.map(({ surname, countryCode }) => [surname, countryCode])
    }

    expect(countriesOf(true)).toEqual([
      ['Glim', 'XB'],
      ['Tarn', null],
    ])
    expect(countriesOf(false)).toEqual([
      ['Glim', 'XA'],
      ['Tarn', 'XA'],
    ])
  })

  it('test_a_thread_says_whether_its_year_is_a_guess_or_a_death', () => {
    const first = (person: SmallTreePerson) =>
      surnameThreads(
        annotateTree(
          smallTree({ me: { surname: 'Glim', father: 'dad' }, dad: { surname: 'Glim', ...person } })
        ),
        'me'
      )[0].earliestYear

    expect(first({ born: smallEvent('A+1650') })).toMatchObject({ year: 1650, isEstimate: true })
    expect(first({ born: smallEvent('/+1650') })).toMatchObject({ year: 1650, isEstimate: true })
    expect(first({ born: 1650 })).toEqual({ year: 1650, isEstimate: false, event: 'birth' })
    expect(first({ died: 1650 })).toEqual({ year: 1650, isEstimate: false, event: 'death' })
  })

  it('test_no_name_can_turn_a_sentence_around', () => {
    const family = smallTree({
      me: { surname: 'Glim', father: 'dad' },
      dad: { surname: 'Glim', father: 'other' },
      other: { surname: 'Tarn' },
    })
    for (const person of family.persons) person.displayName = 'A\u202eB\u200bC'
    const tree = annotateTree(family)
    const [own] = surnameThreads(tree, 'me')

    expect(own.steps.map(({ name }) => name)).toEqual(['ABC', 'ABC'])
    expect(own.stop?.father?.name).toBe('ABC')
    expect(surnameOrder(tree, 'me', 1).surnames[0].person?.name).toBe('ABC')
    expect(surnameCarriersPage(tree, 'me', 'glim', 0)?.rows[0].name).toBe('ABC')
  })

  it('test_a_surname_nobody_has_is_not_shortened_to_its_particles', () => {
    const tree = annotateTree(
      smallTree({ me: { father: 'dad' }, dad: { surname: 'de la Morplin' } })
    )

    expect(surnameRanking(tree, 'me', 'de la Zuvex', 0)).toMatchObject({
      ...{ text: 'de la Zuvex', total: 0 },
    })
    expect(surnameRanking(tree, 'me', 'de la', 0).total).toBe(1)
    expect(surnameRanking(tree, 'me', 'de la Morplin Zuvex', 0).text).toBe('de la Morplin')
  })

  it('test_threads_are_ranked_by_length_and_the_unknown_come_last', () => {
    const threads = surnameThreads(annotateTree(fictionalFamily()), 'root')

    expect(threads.map(({ owner, steps }) => [owner, steps.length])).toEqual([
      ['viewer', 3],
      ['fathersFather', 1],
      ['fathersMother', 1],
      ['mothersFather', 1],
      ['mothersMother', 0],
    ])
    expect(threads[0]).toMatchObject({
      ...{ earliestYear: { year: 1920, isEstimate: false }, isLastDated: true },
      stop: { reason: 'other_surname', surname: 'Vexlantis', father: { id: 'founder' } },
    })
    expect(threads[4]).toMatchObject({ surname: null, missing: 'person', stop: null })
  })

  it('test_a_whole_field_finds_the_surname_it_begins_with', () => {
    const tree = annotateTree(fictionalFamily())
    const asked = (text: string) => surnameRanking(tree, 'root', text, 0)

    expect(asked('vexlantis Glimworth')).toMatchObject({ text: 'vexlantis', total: 1 })
    expect(asked('worth')).toMatchObject({ text: 'worth', total: 1, most: 2 })
    expect(asked('zzz yyy')).toMatchObject({ text: 'zzz yyy', total: 0, rows: [] })
  })
})
