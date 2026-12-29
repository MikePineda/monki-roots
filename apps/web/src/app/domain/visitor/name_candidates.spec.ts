import { annotateTree, redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { visitingFamily } from '../../../testing/visiting-family'
import { whoMayBe } from './name_candidates'
import { VisitorFamily } from './visitor_family'

const familyOf = (tree: TreeData) => new VisitorFamily(annotateTree(tree), tree.rootPersonId)
const family = familyOf(visitingFamily())
const ids = (typed: string, side: Parameters<typeof whoMayBe>[2] = 'unknown', limit = 10) =>
  whoMayBe(family, typed, side, limit).candidates.map(({ person }) => person.id)

describe('"is this you?": whom of the tree a typed name may be', () => {
  it('test_a_full_name_finds_its_person', () => {
    expect(ids('Krellan Glimworth Skrindle')).toEqual(['dad'])
    expect(ids('ombria lucia ñandrel')).toEqual(['aunt'])
  })

  it('test_only_the_living_are_offered', () => {
    // The dead namesake of the uncle is never among them, and neither is a dead grandfather.
    expect(ids('Tavrik Glimworth Skrindle').sort()).toEqual(['farCousin', 'uncle'])
    expect(ids('Íñigo Glimworth Tarnablix')).toEqual([])
  })

  it('test_those_on_the_chosen_side_come_first', () => {
    const paternal = whoMayBe(family, 'Tavrik Glimworth Skrindle', 'paternal', 10)

    expect(paternal.candidates.map(({ person, onSide }) => [person.id, onSide])).toEqual([
      ['uncle', true],
      ['farCousin', false],
    ])
  })

  it.each(['both', 'unknown', 'maternal'] as const)(
    'test_a_side_that_holds_none_of_them_puts_nobody_first: %s',
    (side) => {
      const { candidates } = whoMayBe(family, 'Tavrik Glimworth Skrindle', side, 10)

      // The order of the tree, and nobody marked.
      expect(candidates.map(({ person, onSide }) => [person.id, onSide])).toEqual([
        ['uncle', false],
        ['farCousin', false],
      ])
    }
  )

  it('test_two_namesakes_are_told_apart_by_their_parents', () => {
    const { candidates } = whoMayBe(family, 'Tavrik Glimworth Skrindle', 'paternal', 10)

    expect(candidates).toMatchObject([
      {
        ...{ person: { id: 'uncle' }, namesakes: 1, toldApartBy: 'parents' },
        ...{ father: { name: 'Íñigo Glimworth Tarnablix' }, mother: { name: 'Brisella Skrindle' } },
      },
      {
        ...{ person: { id: 'farCousin' }, namesakes: 1, toldApartBy: 'parents' },
        ...{ father: { name: 'Dorvan Glimworth' }, mother: { name: 'Ysolde Skrindle' } },
      },
    ])
  })

  it('test_somebody_without_a_namesake_needs_nothing_to_be_told_by', () => {
    const [dad] = whoMayBe(family, 'Krellan Glimworth Skrindle', 'unknown', 10).candidates

    expect(dad).toMatchObject({ namesakes: 0, toldApartBy: null })
    // The tree has somebody beside him, through their child.
    expect(dad.partners.map(({ id }) => id)).toEqual(['mum'])
  })

  it('test_namesakes_with_the_same_parents_or_none_are_told_apart_by_who_is_beside_them', () => {
    const living = true
    const twins = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          one: { living, givenName: 'Dorvan', surname: 'Ombravel' },
          two: { living, givenName: 'Dorvan', surname: 'Ombravel' },
          three: { living, givenName: 'Dorvan', surname: 'Ombravel' },
          fenna: { living, givenName: 'Fenna', surname: 'Vexlantis' },
          ysolde: { living, givenName: 'Ysolde', surname: 'Skrindle' },
        },
        {
          couples: [
            { person1Id: 'one', person2Id: 'fenna', marriage: null },
            { person1Id: 'ysolde', person2Id: 'two', marriage: null },
          ],
        }
      )
    )

    expect(whoMayBe(twins, 'Dorvan Ombravel', 'unknown', 10).candidates).toMatchObject([
      { person: { id: 'one' }, namesakes: 2, toldApartBy: 'partner', partners: [{ id: 'fenna' }] },
      { person: { id: 'two' }, namesakes: 2, toldApartBy: 'partner', partners: [{ id: 'ysolde' }] },
      // Nothing in the tree tells this one from the others.
      { person: { id: 'three' }, namesakes: 2, toldApartBy: null, partners: [] },
    ])
  })

  it('test_the_nearest_name_comes_first_on_the_same_side', () => {
    const living = true
    const two = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        long: { living, father: 'pa', givenName: 'Dorvan', surname: 'Ombravel Skrindle' },
        short: { living, givenName: 'Dorvan', surname: 'Ombravel' },
        pa: { givenName: 'Feldrin', surname: 'Ombravel' },
      })
    )
    const found = (typed: string) =>
      whoMayBe(two, typed, 'unknown', 10).candidates.map(({ person }) => person.id)

    // The whole name of one, and the name of the other less a second surname.
    expect(found('Dorvan Ombravel')).toEqual(['short', 'long'])
    // The second surname is the whole name of one; for the other nobody can check it.
    expect(found('Dorvan Ombravel Skrindle')).toEqual(['long', 'short'])
  })

  it('test_a_single_given_name_of_two_or_a_nickname_finds_nobody', () => {
    expect(ids('Ombria Ñandrél Vexlantis')).toEqual([])
    expect(ids('Lucía Ñandrél Vexlantis')).toEqual([])
    expect(ids('Kre Glimworth Skrindle')).toEqual([])
    expect(ids('')).toEqual([])
  })

  it('test_the_list_stops_at_its_limit_and_says_how_many_there_are', () => {
    const answer = whoMayBe(family, 'Tavrik Glimworth Skrindle', 'paternal', 1)

    expect(answer.candidates.map(({ person }) => person.id)).toEqual(['uncle'])
    expect(answer.total).toBe(2)
    expect(answer.livingAreNamed).toBe(true)
  })

  it('test_a_tree_that_hides_the_names_of_the_living_answers_nobody_and_says_so', () => {
    const hidden = familyOf(redactLiving(visitingFamily(), 'hidden'))

    expect(whoMayBe(hidden, 'Krellan Glimworth Skrindle', 'paternal', 10)).toEqual({
      candidates: [],
      total: 0,
      livingAreNamed: false,
    })
  })

  it('test_a_tree_that_shows_only_the_names_of_the_living_still_finds_them', () => {
    const named = familyOf(redactLiving(visitingFamily(), 'name_only'))

    expect(whoMayBe(named, 'Krellan Glimworth Skrindle', 'paternal', 10).candidates).toMatchObject([
      { person: { id: 'dad', name: 'Krellan Glimworth Skrindle' }, onSide: true },
    ])
  })

  it('test_no_candidate_carries_a_year', () => {
    const told = JSON.stringify(whoMayBe(family, 'Tavrik Glimworth Skrindle', 'paternal', 10))

    expect(told).not.toMatch(/19\d\d|20\d\d|year|birth|death/)
  })
})
