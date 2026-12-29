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

  it('test_a_word_that_the_matcher_only_forgives_is_no_evidence', () => {
    // Nobody knows her mother: "Tolland" may be her second surname, and nothing says so.
    expect(read('Carla Wexby Tolland de Thorn', { wife, husband }, [['wife', 'husband']])).toEqual(
      NOBODY
    )
    // A mother without a surname, whose daughter has two given names.
    const mother = { living, gender: 'female', givenName: 'María' } as const
    const torre = { ...husband, surname: 'de la Torre' }
    expect(read('María Elena de la Torre', { mother, torre }, [['mother', 'torre']])).toEqual(
      NOBODY
    )
  })

  it('test_both_surnames_of_the_husband_are_his_unless_the_tree_says_otherwise', () => {
    const couple: [string, string][] = [['wife', 'husband']]
    const found = (surname: string, typed: string) =>
      read(typed, { wife, husband: { ...husband, surname } }, couple).husbands

    expect(found('Thorn', 'Carla Wexby de Thorn Glim')).toEqual(['husband'])
    expect(found('de Montes de Oca', 'Carla Wexby de Montes de Oca')).toEqual(['husband'])
    expect(found('de Montes de Oca', 'Carla Wexby de Oca')).toEqual([])
    expect(found('Thorn Glim', 'Carla Wexby de Thorn Krell')).toEqual([])
  })

  it('test_a_wife_found_by_two_endings_counts_by_the_nearest', () => {
    const pa = { gender: 'male', givenName: 'Anselm', surname: 'Wexby' } as const
    const ma = { gender: 'female', givenName: 'Petra', surname: 'Thorn' } as const
    const hers = { ...wife, father: 'pa', mother: 'ma', surname: 'Wexby Thorn' }
    const persons = { pa, ma, wife: hers, husband: { ...husband, surname: 'Thorn de Krell' } }
    const second = { ...husband, givenName: 'Feldrin', surname: 'Krell' }
    const couples: [string, string][] = [
      ['wife', 'husband'],
      ['wife', 'second'],
    ]

    // "Carla Wexby", less a surname, and "Carla Wexby de Thorn", her whole name; whichever is last.
    expect(read('Carla Wexby de Thorn de Krell', { ...persons, second }, couples)).toEqual({
      wives: [['wife', SAME_NAME]],
      husbands: ['husband', 'second'],
    })
    const third = { ...husband, surname: 'Krell de Krell' }
    expect(
      read('Carla Wexby de Thorn de Krell de Krell', { ...persons, second: third }, couples).wives
    ).toEqual([['wife', SAME_NAME]])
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
      'a woman whose surname the tree does not have',
      { wife: { living, gender: 'female', givenName: 'Carla Wexby' }, husband },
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
