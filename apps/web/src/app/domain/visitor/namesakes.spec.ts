import { annotateTree } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { VisitorFamily } from './visitor_family'

const TODAY = 2026
type Persons = Parameters<typeof smallTree>[0]

function familyOf(persons: Persons, ...couples: [string, string][]): VisitorFamily {
  const tree = smallTree(
    { root: { living: true, givenName: 'Zelpha', surname: 'Glimworth' }, ...persons },
    { couples: couples.map(([a, b]) => ({ person1Id: a, person2Id: b, marriage: null })) }
  )
  return new VisitorFamily(annotateTree(tree), 'root')
}

/** Each name with whose it is, and of each of them the relatives with what is known of them. */
function read(family: VisitorFamily, given: string, thisYear = TODAY) {
  const id = (row: number) => family.tree.graph.persons[row].id
  return family.namesakesNamed([given], family.possibleParents(thisYear)).map((one) => {
    const { relatives, from, kindOf, kinds } = one.made
    return Object.fromEntries(
      one.rows.map((row, at) => [
        id(row),
        [...relatives.slice(from[at], from[at + 1])].map((relative, nth) => {
          const { first, isPartner, isFather } = kinds[kindOf[from[at] + nth]]
          const parts = [isPartner ? 'partner' : 'line', isFather ? 'father' : 'mother']
          return `${id(relative)} ${first.join(' ')} ${parts.join(' ')}`
        }),
      ])
    )
  })
}

const living = true
const him = { living, gender: 'male' } as const
const her = { living, gender: 'female' } as const
const carla = { ...her, givenName: 'Carla', surname: 'Wexby' }
const thorn = { ...him, givenName: 'Brundel', surname: 'Thorn' }

describe('the living who share a name, with the families they made', () => {
  it('test_those_of_one_name_are_one_with_the_family_of_each_apart', () => {
    const family = familyOf(
      {
        ...{ one: carla, two: carla, other: { ...carla, surname: 'Krell' }, husband: thorn },
        son: { ...thorn, father: 'husband', mother: 'one', givenName: 'Tavrik' },
        daughter: { ...her, mother: 'two', givenName: 'Fenna', surname: 'Ombravel' },
        grandson: { ...him, mother: 'daughter', givenName: 'Yortu', surname: 'Tolvane' },
      },
      ['one', 'husband']
    )

    expect(read(family, 'carla')).toEqual([
      {
        one: ['husband thorn partner father', 'son thorn line father'],
        two: ['daughter ombravel line father', 'grandson tolvane line father'],
      },
      { other: [] },
    ])
    expect(read(family, 'nerea')).toEqual([])
  })

  it.each([
    ['a man beside a woman', 'father', 'female', 'male'],
    ['a woman beside a man', 'mother', 'male', 'female'],
    ['somebody of unknown gender beside a woman', 'father', 'female', undefined],
    ['somebody of unknown gender beside a man', 'mother', 'male', undefined],
    ['a man beside somebody of unknown gender', 'father', undefined, 'male'],
    ['a woman beside somebody of unknown gender', 'mother', undefined, 'female'],
  ] as const)('test_of_a_child_of_the_two_%s_is_the_%s', (_, role, gender, partner) => {
    const family = familyOf(
      {
        self: { living, gender, givenName: 'Carla', surname: 'Wexby' },
        partner: { living, gender: partner, givenName: 'Brundel', surname: 'Thorn' },
      },
      ['self', 'partner']
    )

    expect(read(family, 'carla')).toEqual([{ self: [`partner thorn partner ${role}`] }])
  })

  it('test_who_can_be_the_parent_of_nobody_alive_is_not_in_it_until_a_year_makes_them_one', () => {
    const family = familyOf({
      self: carla,
      child: { ...thorn, mother: 'self', born: 2010 },
    })

    expect(read(family, 'carla')).toEqual([{ self: [] }])
    expect(read(family, 'carla', 2060)).toEqual([{ self: ['child thorn line father'] }])
    expect(read(family, 'carla')).toEqual([{ self: [] }])
  })
})
