import { annotateTree } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { marriedReading } from './married_reading'
import { SAME_NAME } from './name_closeness'
import { nameWords } from './name_words'
import { VisitorFamily } from './visitor_family'

const living = true
const wife = { living, gender: 'female', givenName: 'Carla', surname: 'Wexby' } as const
const husband = { living, gender: 'male', givenName: 'Brundel', surname: 'Thorn' } as const

type Persons = Parameters<typeof smallTree>[0]

/** A tree with these persons beside its root, and who of them the name is read as. */
function read(typed: string, persons: Persons, couples: [string, string][] = []) {
  const tree = smallTree(
    { root: { living, givenName: 'Zelpha', surname: 'Glimworth' }, ...persons },
    {
      couples: couples.map(([person1Id, person2Id]) => ({ person1Id, person2Id, marriage: null })),
    }
  )
  const family = new VisitorFamily(annotateTree(tree), tree.rootPersonId)
  const id = (row: number) => family.tree.graph.persons[row].id
  const { wives, husbands } = marriedReading(family, nameWords(typed))
  return {
    wives: [...wives].map(([row, closeness]) => [id(row), closeness]),
    husbands: [...husbands].map(id),
  }
}

const NOBODY = { wives: [], husbands: [] }

describe('a typed name read as a married one', () => {
  it('test_a_living_woman_beside_a_man_of_the_surname_of_the_ending_supports_it', () => {
    const couple: [string, string][] = [['wife', 'husband']]

    expect(read('Carla Wexby de Thorn', { wife, husband }, couple)).toEqual({
      wives: [['wife', SAME_NAME]],
      husbands: ['husband'],
    })
    // Whichever of the two the tree writes first, and whatever the particle.
    expect(read('Carla Wexby del Thorn', { wife, husband }, [['husband', 'wife']])).toEqual({
      wives: [['wife', SAME_NAME]],
      husbands: ['husband'],
    })
  })

  it('test_how_near_her_own_name_is_goes_with_her', () => {
    const whole = { ...wife, surname: 'Wexby Krell' }
    const pa = { gender: 'male', givenName: 'Anselm', surname: 'Wexby' } as const
    const ma = { gender: 'female', givenName: 'Marva', surname: 'Krell' } as const
    const hers = { ...whole, father: 'pa', mother: 'ma' }
    const persons = { wife: hers, pa, ma, husband }

    expect(read('Carla Wexby Krell de Thorn', persons, [['wife', 'husband']]).wives).toEqual([
      ['wife', SAME_NAME],
    ])
    expect(read('Carla Wexby de Thorn', persons, [['wife', 'husband']]).wives).toEqual([
      ['wife', 1],
    ])
    // Another second surname than hers: it is not her name, married or not.
    expect(read('Carla Wexby Tolland de Thorn', persons, [['wife', 'husband']])).toEqual(NOBODY)
  })

  it('test_every_man_of_that_surname_beside_her_is_a_husband_and_nobody_else_is', () => {
    const second = { ...husband, givenName: 'Feldrin' }
    const other = { ...husband, givenName: 'Dorvan', surname: 'Krell' }
    const brother = { ...husband, givenName: 'Tavrik' }
    const beside: [string, string][] = [
      ['wife', 'husband'],
      ['wife', 'second'],
      ['wife', 'other'],
    ]

    const found = read('Carla Wexby de Thorn', { wife, husband, second, other, brother }, beside)

    expect(found.wives).toEqual([['wife', SAME_NAME]])
    expect(found.husbands.sort()).toEqual(['husband', 'second'])
  })

  it('test_two_women_of_the_name_are_each_read_by_who_is_beside_them', () => {
    const namesake = { ...wife }
    const hers = { ...husband, givenName: 'Feldrin', surname: 'Krell' }
    const beside: [string, string][] = [
      ['wife', 'husband'],
      ['namesake', 'hers'],
    ]
    const persons = { wife, husband, namesake, hers }

    expect(read('Carla Wexby de Thorn', persons, beside)).toEqual({
      wives: [['wife', SAME_NAME]],
      husbands: ['husband'],
    })
    expect(read('Carla Wexby de Krell', persons, beside)).toEqual({
      wives: [['namesake', SAME_NAME]],
      husbands: ['hers'],
    })
  })

  it.each<[string, Persons, [string, string][]]>([
    ['nobody beside her', { wife, husband }, []],
    [
      'a man of another surname beside her',
      { wife, husband: { ...husband, surname: 'Krell' } },
      [['wife', 'husband']],
    ],
    [
      'a man whose second surname it is',
      { wife, husband: { ...husband, surname: 'Krell Thorn' } },
      [['wife', 'husband']],
    ],
    [
      'a woman of that surname beside her',
      { wife, husband: { ...husband, gender: 'female' } },
      [['wife', 'husband']],
    ],
    [
      'somebody of that surname of whom the tree does not say man or woman',
      { wife, husband: { ...husband, gender: 'unknown' } },
      [['wife', 'husband']],
    ],
    ['a man of the name', { wife: { ...wife, gender: 'male' }, husband }, [['wife', 'husband']]],
    [
      'somebody of the name of whom the tree does not say man or woman',
      { wife: { ...wife, gender: 'unknown' }, husband },
      [['wife', 'husband']],
    ],
    [
      'a woman who has died',
      { wife: { ...wife, living: false, born: 1900 }, husband },
      [['wife', 'husband']],
    ],
    [
      'a woman of another name',
      { wife: { ...wife, givenName: 'Petra' }, husband },
      [['wife', 'husband']],
    ],
    [
      'a woman of another surname',
      { wife: { ...wife, surname: 'Krell' }, husband },
      [['wife', 'husband']],
    ],
  ])('test_%s_supports_nothing', (_, persons, couples) => {
    expect(read('Carla Wexby de Thorn', persons, couples)).toEqual(NOBODY)
  })

  it.each([
    'Carla Wexby Thorn',
    'Carla Wexby',
    // A surname that begins so, right after the given name.
    'Carla de Thorn',
    // Nothing after it that says a surname.
    'Carla Wexby de',
    'Carla Wexby de la',
    '',
  ])('test_a_name_that_has_no_such_ending_is_not_read_so: %s', (typed) => {
    expect(read(typed, { wife, husband }, [['wife', 'husband']])).toEqual(NOBODY)
  })
})
