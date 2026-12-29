import { annotateTree, redactLiving, type TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { visitingFamily } from '../../../testing/visiting-family'
import type { VisitorSide } from '@monkiroots/shared'
import { whoMayBe } from './name_candidates'
import { VisitorFamily } from './visitor_family'

const familyOf = (tree: TreeData) => new VisitorFamily(annotateTree(tree), tree.rootPersonId)
const family = familyOf(visitingFamily())
const who = (of: VisitorFamily, name: string, side: VisitorSide, limit: number, page = 0) =>
  whoMayBe(of, { name, side, limit, page })
const ids = (typed: string, side: VisitorSide = 'unknown', limit = 10) =>
  who(family, typed, side, limit).candidates.map(({ person }) => person.id)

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
    const paternal = who(family, 'Tavrik Glimworth Skrindle', 'paternal', 10)

    expect(paternal.candidates.map(({ person, onSide }) => [person.id, onSide])).toEqual([
      ['uncle', true],
      ['farCousin', false],
    ])
  })

  it('test_the_chosen_side_and_not_the_order_of_the_tree_puts_somebody_first', () => {
    const living = true
    const dorvan = { living, givenName: 'Dorvan', surname: 'Ombravel' }
    // The namesake the tree has first is on no side; the one it has last is the aunt.
    const sided = familyOf(
      smallTree({
        root: { living, father: 'pa', mother: 'ma', givenName: 'Zelpha', surname: 'Ombravel' },
        stranger: dorvan,
        pa: { father: 'grandpa', givenName: 'Feldrin', surname: 'Ombravel' },
        ma: { father: 'mumsDad', givenName: 'Fenna', surname: 'Krell' },
        grandpa: { givenName: 'Anselm', surname: 'Ombravel' },
        mumsDad: { givenName: 'Yortu', surname: 'Krell' },
        uncle: { ...dorvan, father: 'grandpa' },
        mumsBrother: { ...dorvan, father: 'mumsDad' },
      })
    )
    const order = (side: VisitorSide) =>
      who(sided, 'Dorvan Ombravel', side, 10).candidates.map(({ person, onSide }) =>
        onSide ? `${person.id} on side` : person.id
      )

    expect(order('unknown')).toEqual(['stranger', 'uncle', 'mumsBrother'])
    expect(order('paternal')).toEqual(['uncle on side', 'stranger', 'mumsBrother'])
    expect(order('maternal')).toEqual(['mumsBrother on side', 'stranger', 'uncle'])
  })

  it('test_the_side_goes_before_the_nearness_of_the_name', () => {
    const living = true
    const sided = familyOf(
      smallTree({
        root: { living, father: 'pa', givenName: 'Zelpha', surname: 'Ombravel' },
        // The whole typed name, on no side.
        stranger: { living, givenName: 'Dorvan', surname: 'Ombravel' },
        pa: { father: 'grandpa', givenName: 'Feldrin', surname: 'Ombravel' },
        grandpa: { givenName: 'Anselm', surname: 'Ombravel' },
        grandma: { givenName: 'Petra', surname: 'Krell' },
        // A second surname that was not typed, on the side that was chosen.
        uncle: {
          ...{ living, father: 'grandpa', mother: 'grandma' },
          ...{ givenName: 'Dorvan', surname: 'Ombravel Krell' },
        },
      })
    )
    const order = (side: VisitorSide) =>
      who(sided, 'Dorvan Ombravel', side, 10).candidates.map(({ person }) => person.id)

    expect(order('unknown')).toEqual(['stranger', 'uncle'])
    expect(order('paternal')).toEqual(['uncle', 'stranger'])
  })

  it.each(['both', 'unknown', 'maternal'] as const)(
    'test_a_side_that_holds_none_of_them_puts_nobody_first: %s',
    (side) => {
      const { candidates } = who(family, 'Tavrik Glimworth Skrindle', side, 10)

      // The order of the tree, and nobody marked.
      expect(candidates.map(({ person, onSide }) => [person.id, onSide])).toEqual([
        ['uncle', false],
        ['farCousin', false],
      ])
    }
  )

  it('test_two_namesakes_are_told_apart_by_their_parents', () => {
    const { candidates } = who(family, 'Tavrik Glimworth Skrindle', 'paternal', 10)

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
    const [dad] = who(family, 'Krellan Glimworth Skrindle', 'unknown', 10).candidates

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

    expect(who(twins, 'Dorvan Ombravel', 'unknown', 10).candidates).toMatchObject([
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
      who(two, typed, 'unknown', 10).candidates.map(({ person }) => person.id)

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
    const answer = who(family, 'Tavrik Glimworth Skrindle', 'paternal', 1)

    expect(answer.candidates.map(({ person }) => person.id)).toEqual(['uncle'])
    expect(answer.total).toBe(2)
    expect(answer.livingAreNamed).toBe(true)
  })

  it('test_the_answer_comes_in_pages_with_the_total_on_each', () => {
    const living = true
    const many = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        ...Object.fromEntries(
          Array.from({ length: 19 }, (_, at) => [
            `dorvan${String(at).padStart(2, '0')}`,
            { living, givenName: 'Dorvan', surname: 'Ombravel' },
          ])
        ),
      })
    )
    const page = (at: number) => who(many, 'Dorvan Ombravel', 'unknown', 8, at)
    const shown = (at: number) => page(at).candidates.map(({ person }) => person.id)

    expect(shown(0)).toEqual(Array.from({ length: 8 }, (_, at) => `dorvan0${at}`))
    expect(shown(1)[0]).toBe('dorvan08')
    expect(shown(2)).toEqual(['dorvan16', 'dorvan17', 'dorvan18'])
    expect(shown(3)).toEqual([])
    expect([0, 1, 2, 3].map((at) => [page(at).page, page(at).total])).toEqual([
      ...[
        [0, 19],
        [1, 19],
      ],
      ...[
        [2, 19],
        [3, 19],
      ],
    ])
  })

  it('test_a_namesake_of_an_earlier_page_still_counts_as_one', () => {
    // One a page: the second page shows the cousin, whose namesake the screen still has.
    const second = who(family, 'Tavrik Glimworth Skrindle', 'paternal', 1, 1)

    expect(second.candidates).toMatchObject([
      { person: { id: 'farCousin' }, namesakes: 1, toldApartBy: 'parents' },
    ])
  })

  it('test_a_name_that_ends_in_a_married_name_is_also_read_without_it', () => {
    const living = true
    const married = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          wife: { living, gender: 'female', givenName: 'Quorina', surname: 'Wexby' },
          husband: { living, gender: 'male', givenName: 'Brundel', surname: 'Thorn' },
          // Somebody whose own surnames these are comes before her.
          own: { living, gender: 'female', givenName: 'Quorina', surname: 'Wexby de Thorn' },
          other: { living, gender: 'female', givenName: 'Quorina', surname: 'Krell' },
        },
        { couples: [{ person1Id: 'husband', person2Id: 'wife', marriage: null }] }
      )
    )
    const found = (typed: string) =>
      who(married, typed, 'unknown', 10).candidates.map(({ person }) => person.id)

    expect(found('Quorina Wexby de Thorn')).toEqual(['own', 'wife'])
    expect(found('Quorina Wexby de la Thorn')).toEqual(['own', 'wife'])
    // Without the ending nothing is read differently.
    expect(found('Quorina Wexby')).toEqual(['wife', 'own'])
    // Her own name less the ending, before a name that nothing confirms.
    expect(found('Quorina Krell de Wexby')).toEqual(['other', 'wife'])
  })

  it('test_a_tree_that_hides_the_names_of_the_living_answers_nobody_and_says_so', () => {
    const hidden = familyOf(redactLiving(visitingFamily(), 'hidden'))

    expect(who(hidden, 'Krellan Glimworth Skrindle', 'paternal', 10)).toEqual({
      candidates: [],
      total: 0,
      page: 0,
      livingAreNamed: false,
    })
  })

  it('test_a_tree_that_shows_only_the_names_of_the_living_still_finds_them', () => {
    const named = familyOf(redactLiving(visitingFamily(), 'name_only'))

    expect(who(named, 'Krellan Glimworth Skrindle', 'paternal', 10).candidates).toMatchObject([
      { person: { id: 'dad', name: 'Krellan Glimworth Skrindle' }, onSide: true },
    ])
  })

  it('test_no_candidate_carries_a_year', () => {
    const told = JSON.stringify(who(family, 'Tavrik Glimworth Skrindle', 'paternal', 10))

    expect(told).not.toMatch(/19\d\d|20\d\d|year|birth|death/)
  })
})
