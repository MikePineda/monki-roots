import { annotateTree, type TreeData, type VisitorSide } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { visitingFamily } from '../../../testing/visiting-family'
import { isDescendantViewer } from '../tree/descendant_viewer'
import { DEVICE_VIEWER_ID } from '../tree/device_only_person'
import { parentsMayBe, type ParentSuggestion } from './parent_suggestions'
import { VisitorFamily } from './visitor_family'

const TODAY = 2026
const familyOf = (tree: TreeData) => new VisitorFamily(annotateTree(tree), tree.rootPersonId)
const family = familyOf(visitingFamily())
const suggested = (typed: string, side: VisitorSide = 'unknown', limit = 20) =>
  parentsMayBe(family, typed, side, TODAY, limit).suggestions
const brief = ({ kind, person, partner }: ParentSuggestion) =>
  [kind, person.id, ...(partner === null ? [] : [partner.id])].join(' ')

describe('"are you a child of these two?": whose child a typed name may be', () => {
  it('test_a_couple_with_both_surnames_confirms_both_parents_in_one_answer', () => {
    const [first] = suggested('Dorvan Glimworth Skrindle', 'paternal')

    expect(first).toEqual({
      kind: 'couple',
      person: { id: 'grandpa', name: 'Íñigo Glimworth Tarnablix', gender: 'male', living: false },
      partner: { id: 'grandma', name: 'Brisella Skrindle', gender: 'female', living: false },
      beside: [],
      children: [expect.objectContaining({ id: 'dad' }), expect.objectContaining({ id: 'uncle' })],
      onSide: true,
      viewer: { personId: 'grandpa', line: ['father'], partnerId: 'grandma' },
      asks: null,
      said: ['father'],
    })
    expect(isDescendantViewer(first.viewer)).toBe(true)
  })

  it('test_every_couple_that_fits_is_offered_the_chosen_side_first', () => {
    expect(suggested('Dorvan Glimworth Skrindle', 'paternal').map(brief)).toEqual([
      'couple grandpa grandma',
      'couple farDad farMum',
      // Read as one surname of two words, which is what one record may hold.
      'father lateTavrik',
    ])
    expect(suggested('Dorvan Glimworth Skrindle', 'paternal').map(({ onSide }) => onSide)).toEqual([
      true,
      false,
      false,
    ])
  })

  it.each(['both', 'unknown'] as const)(
    'test_without_one_side_the_whole_tree_is_searched_alike: %s',
    (side) => {
      const found = suggested('Dorvan Glimworth Skrindle', side)

      expect(found.map(brief)).toEqual([
        'couple grandpa grandma',
        'couple farDad farMum',
        'father lateTavrik',
      ])
      expect(found.every(({ onSide }) => !onSide)).toBe(true)
    }
  )

  it('test_a_couple_fits_by_the_first_surname_of_the_man_and_the_first_of_the_woman', () => {
    // Neither the second surname of the father nor the surnames the other way round.
    expect(suggested('Dorvan Tarnablix Skrindle').map(brief)).not.toContain(
      'couple grandpa grandma'
    )
    expect(suggested('Dorvan Skrindle Glimworth').filter(({ kind }) => kind === 'couple')).toEqual(
      []
    )
  })

  it('test_compound_given_names_and_surnames_of_several_words_are_read_against_the_tree', () => {
    expect(suggested('Ana Lucía de la Morplington Wobble de Thorn').map(brief)).toEqual([
      'couple wobPa wobMa',
    ])
    expect(suggested('ana lucia morplington wobble').map(brief)).toEqual(['couple wobPa wobMa'])
  })

  it('test_one_typed_surname_offers_who_could_be_the_father_alone', () => {
    const found = suggested('Dorvan Ñandrél', 'maternal')

    expect(found).toMatchObject([
      {
        ...{ kind: 'father', person: { id: 'mumsDad' }, partner: null, onSide: true },
        // The tree has somebody beside him: whether the visitor descends from her too is asked.
        beside: [{ id: 'mumsMum', name: 'Fenna Vexlantis' }],
        children: [{ id: 'mum' }, { id: 'aunt' }],
        viewer: null,
        asks: { kind: 'descendant', personId: 'mumsDad', steps: 1, line: null, partnerId: null },
        said: ['father'],
      },
    ])
  })

  it('test_a_parent_alone_with_nobody_beside_them_is_a_whole_answer', () => {
    const uncle = suggested('Dorvan Glimworth').find(({ person }) => person.id === 'uncle')

    expect(uncle).toMatchObject({
      kind: 'father',
      beside: [],
      viewer: { personId: 'uncle', line: ['father'], partnerId: null },
      asks: null,
    })
  })

  it('test_when_only_the_first_surname_fits_each_possible_father_is_offered_alone', () => {
    expect(suggested('Dorvan Glimworth Zandrobar', 'paternal').map(brief)).toEqual([
      ...['father dad', 'father uncle', 'father grandpa', 'father greatGrandpa'],
      ...['father farCousin', 'father farDad', 'father lateTavrik'],
    ])
  })

  it('test_when_only_the_second_surname_fits_each_possible_mother_is_offered_alone', () => {
    const found = suggested('Dorvan Ombravel Skrindle', 'paternal')

    expect(found.map(brief)).toEqual(['mother grandma', 'mother farMum'])
    expect(found[0]).toMatchObject({
      said: ['mother'],
      beside: [{ id: 'grandpa' }],
      asks: { personId: 'grandma', steps: 1, line: null },
    })
    expect(found[1]).toMatchObject({ onSide: false })
  })

  it('test_a_woman_is_never_offered_as_a_father_nor_a_man_as_a_mother', () => {
    // The root is a woman called Glimworth, and her father's father a man called so.
    const fathers = suggested('Dorvan Glimworth').map(({ person }) => person.id)
    const mothers = suggested('Dorvan Zandrobar Glimworth').filter(({ kind }) => kind === 'mother')

    expect(fathers).not.toContain('root')
    expect(fathers).toContain('grandpa')
    // Somebody whose gender the tree does not know may be either.
    expect(fathers).toContain('lateTavrik')
    expect(mothers.map(brief)).toEqual(['mother root', 'mother lateTavrik'])
  })

  it('test_without_a_father_the_parents_of_the_father_are_offered_and_the_rest_is_asked', () => {
    const found = suggested('Dorvan Fizzlemoor Skrindle')

    expect(found.map(brief)).toEqual([
      'mother grandma',
      'mother farMum',
      'grandparents elder elderWife',
    ])
    expect(found[2]).toMatchObject({
      person: { id: 'elder', name: 'Anselm Fizzlemoor' },
      partner: { id: 'elderWife', name: 'Petra Krell' },
      // Which child of theirs is the parent, and who the other parent is: questions, no guesses.
      viewer: null,
      asks: { kind: 'descendant', personId: 'elder', steps: 2, line: null, partnerId: null },
      said: ['father', 'father'],
    })
  })

  it('test_grandparents_are_not_offered_while_somebody_could_be_the_father', () => {
    const kinds = suggested('Dorvan Glimworth').map(({ kind }) => kind)

    expect(kinds).toContain('father')
    expect(kinds).not.toContain('grandparents')
  })

  it('test_a_grandfather_alone_is_offered_without_a_partner', () => {
    const lonely = familyOf(
      smallTree({
        root: { living: true, givenName: 'Zelpha', surname: 'Glimworth' },
        elder: { gender: 'male', born: 1820, givenName: 'Anselm', surname: 'Fizzlemoor' },
      })
    )

    expect(
      parentsMayBe(lonely, 'Dorvan Fizzlemoor', 'unknown', TODAY, 5).suggestions
    ).toMatchObject([
      { kind: 'grandparents', person: { id: 'elder' }, partner: null, asks: { steps: 2 } },
    ])
  })

  it('test_nobody_who_could_not_have_a_living_child_is_offered', () => {
    const offered = (typed: string, thisYear = TODAY) =>
      parentsMayBe(family, typed, 'unknown', thisYear, 20).suggestions.flatMap(
        ({ person, partner }) => [person.id, ...(partner === null ? [] : [partner.id])]
      )

    // A couple of 1700, and one of before the legend cutoff.
    expect(offered('Dorvan Ombravel Fizzlemoor')).not.toContain('oldPa')
    expect(offered('Dorvan Ombravel Fizzlemoor')).not.toContain('oldMa')
    expect(offered('Dorvan Ombravel')).toEqual([])
    expect(offered('Dorvan Quandrel Zandrobar')).toEqual([])
    // The same couple was a possible one in its own time.
    expect(offered('Dorvan Ombravel Fizzlemoor', 1800).slice(0, 2)).toEqual(['oldPa', 'oldMa'])
  })

  it('test_somebody_found_with_the_other_parent_is_not_offered_alone_as_well', () => {
    // Another reading takes "Wobble de Thorn" for the second surname of an unknown first one.
    const found = suggested('Ana Lucía de la Morplington Wobble de Thorn')

    expect(found.filter(({ person }) => person.id === 'wobMa')).toEqual([])
  })

  it('test_a_name_without_a_surname_or_with_one_the_tree_does_not_have_finds_nobody', () => {
    expect(suggested('Dorvan')).toEqual([])
    expect(suggested('')).toEqual([])
    expect(suggested('Dorvan Zzyzx Qwfp')).toEqual([])
  })

  it('test_the_list_stops_at_its_limit_and_says_how_many_there_are', () => {
    const answer = parentsMayBe(family, 'Dorvan Glimworth Skrindle', 'paternal', TODAY, 1)

    expect(answer.suggestions.map(brief)).toEqual(['couple grandpa grandma'])
    expect(answer.total).toBe(3)
  })

  it('test_exactly_one_of_an_answer_and_a_question_comes_with_each_suggestion', () => {
    const all = [
      ...suggested('Dorvan Glimworth Skrindle'),
      ...suggested('Dorvan Glimworth Zandrobar'),
      ...suggested('Dorvan Fizzlemoor Skrindle'),
    ]

    expect(all.length).toBeGreaterThan(10)
    for (const { viewer, asks, said } of all) {
      expect((viewer === null) !== (asks === null)).toBe(true)
      if (viewer !== null) expect(viewer.line).toEqual(said)
      if (asks !== null) expect(asks.steps).toBe(said.length)
    }
  })

  it('test_a_tree_that_cannot_be_drawn_from_outside_offers_nobody', () => {
    const tree = visitingFamily()
    tree.persons.push({ ...tree.persons[1], id: DEVICE_VIEWER_ID })

    expect(parentsMayBe(familyOf(tree), 'Dorvan Glimworth Skrindle', 'unknown', TODAY, 5)).toEqual({
      suggestions: [],
      total: 0,
    })
  })

  it('test_no_suggestion_carries_a_year', () => {
    const told = JSON.stringify(suggested('Dorvan Glimworth Skrindle'))

    expect(told).not.toMatch(/1[89]\d\d|20\d\d|year|birth|death/)
  })
})
