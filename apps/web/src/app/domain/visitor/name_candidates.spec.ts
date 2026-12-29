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

  it('test_a_namesake_of_a_later_page_counts_from_the_first_page_on', () => {
    // One a page: the first page already says that there is another Tavrik.
    const first = who(family, 'Tavrik Glimworth Skrindle', 'paternal', 1, 0)

    expect(first.candidates).toMatchObject([
      { person: { id: 'uncle' }, namesakes: 1, toldApartBy: 'parents' },
    ])
  })

  it('test_what_tells_namesakes_apart_is_said_of_the_whole_answer_and_no_page_takes_it_back', () => {
    const living = true
    const dorvan = { living, givenName: 'Dorvan', surname: 'Ombravel' }
    const brothers = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          // The first two have different parents; the third has those of the first.
          one: { ...dorvan, father: 'pa', mother: 'ma' },
          two: { ...dorvan, father: 'otherPa', mother: 'otherMa' },
          three: { ...dorvan, father: 'pa', mother: 'ma' },
          pa: { givenName: 'Feldrin', surname: 'Ombravel' },
          ma: { givenName: 'Marva', surname: 'Krell' },
          otherPa: { givenName: 'Anselm', surname: 'Ombravel' },
          otherMa: { givenName: 'Petra', surname: 'Krell' },
          fenna: { living, givenName: 'Fenna', surname: 'Vexlantis' },
        },
        { couples: [{ person1Id: 'one', person2Id: 'fenna', marriage: null }] }
      )
    )
    const told = (limit: number, page: number) =>
      who(brothers, 'Dorvan Ombravel', 'unknown', limit, page).candidates.map(
        ({ person, namesakes, toldApartBy }) => `${person.id} ${namesakes} ${toldApartBy}`
      )
    const whole = ['one 2 partner', 'two 2 parents', 'three 2 null']

    expect(told(10, 0)).toEqual(whole)
    // Two a page: the first page does not say "by the parents" of one whom the next page
    // shows with a brother of the same parents.
    expect([...told(2, 0), ...told(2, 1)]).toEqual(whole)
    expect([0, 1, 2].flatMap((page) => told(1, page))).toEqual(whole)
  })

  it('test_namesakes_are_those_of_the_same_names_whatever_the_particles_and_the_case', () => {
    const living = true
    const same = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        one: { living, givenName: 'Ana Lucía', surname: 'de la Morplington' },
        two: { living, givenName: 'ANA LUCIA', surname: 'Morplington' },
        // Found too, with "Lucía" for a surname that nothing denies: no namesake of theirs.
        other: { living, givenName: 'Ana', surname: 'Morplington' },
      })
    )

    expect(
      who(same, 'Ana Lucía Morplington', 'unknown', 10).candidates.map(
        ({ person, namesakes }) => `${person.id} ${namesakes}`
      )
    ).toEqual(['one 1', 'two 1', 'other 0'])
  })

  it('test_a_page_far_past_the_end_is_empty_and_still_says_the_total', () => {
    expect(who(family, 'Tavrik Glimworth Skrindle', 'paternal', 1000, 1_000_000)).toEqual({
      ...{ candidates: [], total: 2, page: 1_000_000 },
      livingAreNamed: true,
    })
  })

  it('test_a_married_name_finds_the_woman_whom_the_tree_has_beside_a_man_of_that_surname', () => {
    const living = true
    const married = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          wife: { living, gender: 'female', givenName: 'Carla', surname: 'Wexby' },
          husband: { living, gender: 'male', givenName: 'Brundel', surname: 'Thorn' },
          // Somebody whose own surnames these are comes before her.
          own: { living, gender: 'female', givenName: 'Carla', surname: 'Wexby de Thorn' },
          other: { living, gender: 'female', givenName: 'Carla', surname: 'Krell' },
        },
        { couples: [{ person1Id: 'husband', person2Id: 'wife', marriage: null }] }
      )
    )
    const found = (typed: string) =>
      who(married, typed, 'unknown', 10).candidates.map(({ person }) => person.id)

    expect(found('Carla Wexby de Thorn')).toEqual(['own', 'wife'])
    expect(found('Carla Wexby de la Thorn')).toEqual(['own', 'wife'])
    expect(found('Carla Wexby del Thorn')).toEqual(['own', 'wife'])
    // Without the ending nothing is read differently.
    expect(found('Carla Wexby')).toEqual(['wife', 'own'])
    // Nobody called Wexby is beside the other Carla: the ending is a surname that nothing
    // confirms, for her as for the wife, and the tree has the wife first.
    expect(found('Carla Krell de Wexby')).toEqual(['wife', 'other'])
  })

  it('test_a_woman_found_by_her_own_name_and_by_her_married_one_counts_by_the_nearest', () => {
    const living = true
    const carla = { living, gender: 'female', givenName: 'Carla', surname: 'Wexby' } as const
    const thorn = { living, gender: 'male', givenName: 'Brundel', surname: 'Thorn' } as const
    const order = (persons: Parameters<typeof smallTree>[0], couples: [string, string][]) =>
      who(
        familyOf(
          smallTree(
            { root: { living, givenName: 'Zelpha', surname: 'Glimworth' }, ...persons },
            { couples: couples.map(([a, b]) => ({ person1Id: a, person2Id: b, marriage: null })) }
          )
        ),
        ...(['Carla Wexby de Thorn', 'unknown', 10] as const)
      ).candidates.map(({ person }) => person.id)

    // The tree has the farther one first. Her own whole name comes before a married one.
    expect(
      order(
        { wife: carla, one: thorn, own: { ...carla, surname: 'Wexby de Thorn' }, other: thorn },
        [
          ['wife', 'one'],
          ['own', 'other'],
        ]
      )
    ).toEqual(['own', 'wife'])
    // And a married name comes before a surname that nobody can check.
    expect(order({ stranger: carla, wife: carla, one: thorn }, [['wife', 'one']])).toEqual([
      ...['wife', 'stranger'],
    ])
  })

  it('test_somebody_without_parents_is_not_told_apart_by_them', () => {
    const living = true
    const dorvan = { living, givenName: 'Dorvan', surname: 'Ombravel' }
    const two = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        orphan: dorvan,
        son: { ...dorvan, father: 'pa' },
        pa: { givenName: 'Feldrin', surname: 'Ombravel' },
      })
    )

    // The screen would have no names of parents to show for the first.
    expect(who(two, 'Dorvan Ombravel', 'unknown', 10).candidates).toMatchObject([
      { person: { id: 'orphan' }, namesakes: 1, toldApartBy: null },
      { person: { id: 'son' }, namesakes: 1, toldApartBy: 'parents' },
    ])
  })

  it('test_the_order_of_those_beside_two_namesakes_tells_nobody_apart', () => {
    const living = true
    const dorvan = { living, givenName: 'Dorvan', surname: 'Ombravel' }
    const fenna = { living, givenName: 'Fenna', surname: 'Vexlantis' }
    const ysolde = { living, givenName: 'Ysolde', surname: 'Skrindle' }
    const couple = (person1Id: string, person2Id: string) => ({
      ...{ person1Id, person2Id, marriage: null },
    })
    const two = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          ...{ one: dorvan, two: dorvan },
          ...{ fenna, ysolde, otherFenna: fenna, otherYsolde: ysolde },
        },
        {
          couples: [
            ...[couple('one', 'fenna'), couple('one', 'ysolde')],
            ...[couple('two', 'otherYsolde'), couple('two', 'otherFenna')],
          ],
        }
      )
    )
    const { candidates } = who(two, 'Dorvan Ombravel', 'unknown', 10)

    expect(candidates.map(({ partners }) => partners.map(({ name }) => name))).toEqual([
      ['Fenna Vexlantis', 'Ysolde Skrindle'],
      ['Ysolde Skrindle', 'Fenna Vexlantis'],
    ])
    expect(candidates.map(({ toldApartBy }) => toldApartBy)).toEqual([null, null])
  })

  it('test_an_ending_that_the_tree_does_not_support_is_a_word_of_the_name_like_any_other', () => {
    const living = true
    const woman = { living, gender: 'female', givenName: 'Carla', surname: 'Wexby' } as const
    const man = { living, gender: 'male', givenName: 'Brundel', surname: 'Thorn' } as const
    const beside = (one: string, other: string) => ({ person1Id: one, person2Id: other })
    const tree = (persons: Parameters<typeof smallTree>[0], couples: [string, string][]) =>
      familyOf(
        smallTree(
          { root: { living, givenName: 'Zelpha', surname: 'Glimworth' }, ...persons },
          { couples: couples.map(([a, b]) => ({ ...beside(a, b), marriage: null })) }
        )
      )
    const found = (of: VisitorFamily, typed = 'Carla Wexby de Thorn') =>
      who(of, typed, 'unknown', 10).candidates.map(({ person }) => person.id)

    // Her mother is known and is not called Thorn: with a husband of that name it is her
    // married name, and without one it is the name of somebody else.
    const hers = { ...woman, mother: 'ma' }
    const ma = { gender: 'female', givenName: 'Marva', surname: 'Krell' } as const
    expect(found(tree({ wife: hers, ma, husband: man }, [['wife', 'husband']]))).toEqual(['wife'])
    // Nobody beside her.
    expect(found(tree({ wife: hers, ma, husband: man }, []))).toEqual([])
    // Somebody of another surname beside her.
    const krell = { ...man, surname: 'Krell' }
    expect(found(tree({ wife: hers, ma, husband: krell }, [['wife', 'husband']]))).toEqual([])
    // Beside a woman called Thorn: no husband.
    const her = { ...man, gender: 'female' } as const
    expect(found(tree({ wife: hers, ma, husband: her }, [['wife', 'husband']]))).toEqual([])
    // A man's name is never read as a married one.
    const him = { ...hers, gender: 'male' } as const
    expect(found(tree({ wife: him, ma, husband: man }, [['wife', 'husband']]))).toEqual([])
    // Nor is the name of a woman who has died that of whoever comes in.
    const late = { ...hers, living: false, born: 1900 }
    expect(found(tree({ wife: late, ma, husband: man }, [['wife', 'husband']]))).toEqual([])
    // A given name that ends so is no married name: "de Jesús" finds whose it is.
    const luz = { ...hers, givenName: 'Luz María de Lourdes' }
    expect(
      found(
        tree({ wife: luz, ma, husband: man }, [['wife', 'husband']]),
        'Luz María de Lourdes Wexby'
      )
    ).toEqual(['wife'])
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
