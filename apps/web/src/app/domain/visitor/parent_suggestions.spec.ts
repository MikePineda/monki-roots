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
const asked = (of: VisitorFamily, name: string, side: VisitorSide = 'unknown', more = {}) =>
  parentsMayBe(of, { name, side, limit: 20, page: 0, thisYear: TODAY, except: null, ...more })
const suggested = (typed: string, side: VisitorSide = 'unknown', limit = 20) =>
  asked(family, typed, side, { limit }).suggestions
const brief = ({ kind, person, partner }: ParentSuggestion) =>
  [kind, person.id, ...(partner === null ? [] : [partner.id])].join(' ')
const briefly = (of: VisitorFamily, name: string, side: VisitorSide = 'unknown', more = {}) =>
  asked(of, name, side, more).suggestions.map(brief)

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

  it('test_every_couple_that_fits_is_offered_then_a_parent_alone_then_grandparents', () => {
    const found = suggested('Dorvan Glimworth Skrindle', 'paternal')

    expect(found.map(brief)).toEqual([
      // The grandparents of the root are a generation from its parents; the others are tied to nobody.
      'couple grandpa grandma',
      'couple farDad farMum',
      // Read as one surname of two words, which is what one record may hold.
      'parent lateTavrik',
      // The first surname goes from father to father: they may be the parents of the father.
      'grandparents dad mum',
      'grandparents greatGrandpa greatGrandma',
    ])
    expect(found.map(({ onSide }) => onSide)).toEqual([true, false, false, true, true])
  })

  it.each(['both', 'unknown'] as const)(
    'test_without_one_side_the_whole_tree_is_searched_and_nobody_is_marked: %s',
    (side) => {
      const found = suggested('Dorvan Glimworth Skrindle', side)

      expect(found.map(brief).slice(0, 3)).toEqual([
        'couple grandpa grandma',
        'couple farDad farMum',
        'parent lateTavrik',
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
    // "de Thorn" may be a married name, and is still the end of her surname of three words.
    expect(suggested('Ana Lucía de la Morplington Wobble de Thorn').map(brief)).toEqual([
      'couple wobPa wobMa',
    ])
    expect(suggested('ana lucia morplington wobble').map(brief)).toEqual(['couple wobPa wobMa'])
  })

  it('test_one_typed_surname_offers_who_could_be_the_father_alone', () => {
    const found = suggested('Dorvan Ñandrél', 'maternal')

    expect(found.map(brief)).toEqual(['father mumsDad', 'grandparents mumsDad mumsMum'])
    expect(found.slice(0, 1)).toMatchObject([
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
    const fathers = briefly(family, 'Dorvan Glimworth Zandrobar', 'paternal').filter(
      (one) => !one.startsWith('grandparents')
    )

    expect(fathers).toEqual([
      // The living, those of the generation of the root's parents before a stranger.
      ...['father dad', 'father uncle', 'father farCousin'],
      // The dead, by how near their generation is, then the one born last.
      ...['father grandpa', 'father greatGrandpa', 'father farDad', 'parent lateTavrik'],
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
    const fathers = suggested('Dorvan Glimworth').flatMap(({ kind, person }) =>
      kind === 'father' ? [person.id] : []
    )
    const mothers = suggested('Dorvan Zandrobar Glimworth').filter(
      ({ said }) => said.join() === 'mother'
    )

    expect(fathers).not.toContain('root')
    expect(fathers).toContain('grandpa')
    expect(mothers.map(brief)).toEqual(['mother root', 'parent lateTavrik'])
    for (const { kind, person, partner } of suggested('Dorvan Glimworth Glimworth')) {
      expect(person.gender, brief({ kind, person, partner } as ParentSuggestion)).not.toBe(
        kind === 'mother' ? 'male' : 'female'
      )
      expect(partner?.gender).not.toBe('male')
    }
  })

  it('test_somebody_of_unknown_gender_always_comes_with_the_question', () => {
    const byFirst = suggested('Dorvan Glimworth').find(({ person }) => person.id === 'lateTavrik')
    const bySecond = suggested('Dorvan Zandrobar Glimworth').find(
      ({ person, said }) => person.id === 'lateTavrik' && said[0] === 'mother'
    )

    // Nobody is beside them, and still one press makes them neither a father nor a mother.
    expect(byFirst).toMatchObject({
      ...{ kind: 'parent', beside: [], viewer: null, said: ['father'] },
      asks: { kind: 'descendant', personId: 'lateTavrik', steps: 1, line: null, partnerId: null },
    })
    expect(bySecond).toMatchObject({ kind: 'parent', viewer: null, said: ['mother'] })
  })

  it('test_a_couple_with_somebody_of_unknown_gender_is_offered_with_the_question_too', () => {
    const unknown = familyOf(
      smallTree(
        {
          root: { living: true, givenName: 'Zelpha', surname: 'Glimworth' },
          one: { born: 1950, givenName: 'Brundel', surname: 'Ombravel' },
          other: { gender: 'female', born: 1952, givenName: 'Marva', surname: 'Krell' },
        },
        { couples: [{ person1Id: 'one', person2Id: 'other', marriage: null }] }
      )
    )

    expect(asked(unknown, 'Dorvan Ombravel Krell').suggestions).toMatchObject([
      {
        ...{ kind: 'couple', person: { id: 'one', gender: 'unknown' }, partner: { id: 'other' } },
        viewer: null,
        asks: { kind: 'descendant', personId: 'one', steps: 1, line: null, partnerId: null },
      },
    ])
  })

  it('test_the_parents_of_the_father_are_offered_and_the_rest_is_asked', () => {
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

  it('test_grandparents_are_offered_beside_those_who_could_be_the_father', () => {
    // A grandchild of the grandfather of 1920: seven men could be the father by the surname.
    const found = briefly(family, 'Dorvan Glimworth Zandrobar', 'paternal')

    expect(found.slice(0, 7).every((one) => /^(father|parent) /.test(one))).toBe(true)
    expect(found.slice(7)).toEqual([
      // The living first, then the generation of the grandparents of the root.
      'grandparents dad mum',
      'grandparents grandpa grandma',
      'grandparents greatGrandpa greatGrandma',
      'grandparents farDad farMum',
    ])
  })

  it('test_a_man_with_nobody_beside_him_is_a_grandfather_only_when_none_could_be_the_father', () => {
    // The uncle has nobody beside him: offered as the father, and once.
    expect(briefly(family, 'Dorvan Glimworth').filter((one) => one.endsWith(' uncle'))).toEqual([
      'father uncle',
    ])
  })

  it('test_a_couple_found_as_the_parents_is_not_offered_as_the_grandparents_too', () => {
    expect(briefly(family, 'Dorvan Glimworth Skrindle')).not.toContain(
      'grandparents grandpa grandma'
    )
  })

  it('test_a_grandfather_alone_is_offered_without_a_partner', () => {
    const lonely = familyOf(
      smallTree({
        root: { living: true, givenName: 'Zelpha', surname: 'Glimworth' },
        elder: { gender: 'male', born: 1820, givenName: 'Anselm', surname: 'Fizzlemoor' },
      })
    )

    expect(asked(lonely, 'Dorvan Fizzlemoor').suggestions).toMatchObject([
      { kind: 'grandparents', person: { id: 'elder' }, partner: null, asks: { steps: 2 } },
    ])
  })

  it('test_nobody_who_could_not_have_a_living_child_is_offered', () => {
    const offered = (typed: string, thisYear = TODAY) =>
      asked(family, typed, 'unknown', { thisYear }).suggestions.flatMap(({ person, partner }) => [
        person.id,
        ...(partner === null ? [] : [partner.id]),
      ])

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

  it('test_the_answer_comes_in_pages_of_the_same_order_with_the_total_on_each', () => {
    const all = briefly(family, 'Dorvan Glimworth Zandrobar', 'paternal')
    const page = (at: number) =>
      asked(family, 'Dorvan Glimworth Zandrobar', 'paternal', { limit: 8, page: at })

    expect(all).toHaveLength(11)
    expect(page(0).suggestions.map(brief)).toEqual(all.slice(0, 8))
    expect(page(1).suggestions.map(brief)).toEqual(all.slice(8))
    expect(page(2).suggestions).toEqual([])
    expect([0, 1, 2].map((at) => [page(at).page, page(at).total])).toEqual([
      ...[
        [0, 11],
        [1, 11],
      ],
      [2, 11],
    ])
  })

  it('test_a_living_couple_comes_before_one_of_another_century_with_the_same_surnames', () => {
    // The tree has the old couple first, and on the side that was chosen.
    const two = familyOf(
      smallTree(
        {
          root: { living: true, father: 'pa', givenName: 'Zelpha', surname: 'Ombravel' },
          pa: {
            father: 'oldHim',
            mother: 'oldHer',
            givenName: 'Feldrin',
            surname: 'Ombravel Krell',
          },
          oldHim: { gender: 'male', born: 1838, givenName: 'Anselm', surname: 'Ombravel' },
          oldHer: { gender: 'female', born: 1857, givenName: 'Petra', surname: 'Krell' },
          him: { gender: 'male', living: true, givenName: 'Brundel', surname: 'Ombravel' },
          her: { gender: 'female', living: true, givenName: 'Marva', surname: 'Krell' },
        },
        { couples: [{ person1Id: 'him', person2Id: 'her', marriage: null }] }
      )
    )
    const couples = (side: VisitorSide) =>
      briefly(two, 'Dorvan Ombravel Krell', side).filter((one) => one.startsWith('couple'))

    expect(couples('unknown')).toEqual(['couple him her', 'couple oldHim oldHer'])
    expect(couples('paternal')).toEqual(['couple him her', 'couple oldHim oldHer'])
  })

  it('test_the_chosen_side_and_not_the_order_of_the_tree_decides_within_a_generation', () => {
    const living = true
    const dorvan = { living, gender: 'male', givenName: 'Brundel', surname: 'Ombravel' } as const
    const sided = familyOf(
      smallTree({
        root: {
          ...{ living, gender: 'female', father: 'pa', mother: 'ma' },
          ...{ givenName: 'Zelpha', surname: 'Ombravel' },
        },
        pa: { father: 'grandpa', givenName: 'Feldrin', surname: 'Krell' },
        ma: { father: 'mumsDad', givenName: 'Fenna', surname: 'Krell' },
        grandpa: { givenName: 'Anselm', surname: 'Krell' },
        mumsDad: { givenName: 'Yortu', surname: 'Krell' },
        // Both of the generation of the parents of the root; the tree has the mother's brother first.
        mumsBrother: { ...dorvan, father: 'mumsDad' },
        uncle: { ...dorvan, father: 'grandpa' },
      })
    )
    const fathers = (side: VisitorSide) =>
      asked(sided, 'Dorvan Ombravel', side).suggestions.map(({ person, onSide }) =>
        onSide ? `${person.id} on side` : person.id
      )

    expect(fathers('unknown')).toEqual(['mumsBrother', 'uncle'])
    expect(fathers('maternal')).toEqual(['mumsBrother on side', 'uncle'])
    expect(fathers('paternal')).toEqual(['uncle on side', 'mumsBrother'])
  })

  it('test_the_side_goes_below_the_generation_and_above_the_year', () => {
    const dated = (born: number) =>
      ({ gender: 'male', born, givenName: 'Brundel', surname: 'Ombravel' }) as const
    const sided = familyOf(
      smallTree({
        root: { living: true, father: 'pa', mother: 'ma', givenName: 'Zelpha', surname: 'Krell' },
        pa: { father: 'grandpa', givenName: 'Feldrin', surname: 'Krell' },
        ma: { father: 'mumsDad', givenName: 'Fenna', surname: 'Krell' },
        grandpa: { father: 'far', givenName: 'Anselm', surname: 'Krell' },
        far: { givenName: 'Quimbo', surname: 'Krell' },
        mumsDad: { givenName: 'Yortu', surname: 'Krell' },
        // Of the generation of the parents: the mother's brother was born last.
        uncle: { ...dated(1950), father: 'grandpa' },
        mumsBrother: { ...dated(1960), father: 'mumsDad' },
        mumsOtherBrother: { ...dated(1955), father: 'mumsDad' },
        // A generation further on the father's side, and born later than all of them.
        greatUncle: { ...dated(1965), father: 'far' },
      })
    )
    const fathers = (side: VisitorSide) =>
      asked(sided, 'Dorvan Ombravel', side).suggestions.map(({ person }) => person.id)

    // Without a side the year decides inside a generation.
    expect(fathers('unknown')).toEqual(['mumsBrother', 'mumsOtherBrother', 'uncle', 'greatUncle'])
    // The side puts the uncle first, and never the great-uncle above the mother's brothers.
    expect(fathers('paternal')).toEqual(['uncle', 'mumsBrother', 'mumsOtherBrother', 'greatUncle'])
  })

  it('test_a_child_of_the_family_is_not_offered_and_a_relative_with_nobody_is', () => {
    const living = true
    const young = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        boy: { living, gender: 'male', born: 2015, givenName: 'Brundel', surname: 'Ombravel' },
        // No child, nobody beside him, and no date: he may be a father all the same.
        man: { living, gender: 'male', givenName: 'Feldrin', surname: 'Ombravel' },
      })
    )

    expect(briefly(young, 'Dorvan Ombravel')).toEqual(['father man'])
  })

  it('test_nobody_is_offered_as_their_own_parent', () => {
    // The father of the root, by his whole name: his parents are found, and he is not his own father.
    const own = briefly(family, 'Krellan Glimworth Skrindle')

    expect(own[0]).toBe('couple grandpa grandma')
    expect(own.join()).not.toMatch(/\bdad\b/)
    // Without the second surname he may be the father of a son with his name.
    expect(briefly(family, 'Krellan Glimworth')).toContain('father dad')
    // And the dead carry no visitor: a namesake of the late Tavrik may be their child.
    expect(briefly(family, 'Tavrik Glimworth Skrindle')).toContain('parent lateTavrik')
    expect(briefly(family, 'Tavrik Glimworth Skrindle').join()).not.toMatch(/uncle|farCousin/)
  })

  it('test_whoever_the_visitor_said_they_are_is_never_among_the_parents', () => {
    const without = (except: string) =>
      asked(family, 'Dorvan Glimworth Skrindle', 'paternal', { except }).suggestions.flatMap(
        ({ person, partner }) => [person.id, ...(partner === null ? [] : [partner.id])]
      )

    expect(without('nobody of the tree')).toContain('grandma')
    expect(without('grandma')).not.toContain('grandma')
    expect(without('dad')).not.toContain('dad')
    expect(without('mum')).not.toContain('mum')
    expect(without('lateTavrik')).not.toContain('lateTavrik')
  })

  it('test_whoever_is_left_out_is_not_asked_about_beside_a_parent_either', () => {
    const mother = (except: string | null) =>
      asked(family, 'Dorvan Ombravel Ñandrél', 'unknown', { except }).suggestions.find(
        ({ person }) => person.id === 'mum'
      )

    expect(mother(null)).toMatchObject({ kind: 'mother', beside: [{ id: 'dad' }], viewer: null })
    // With nobody else beside her, she is a whole answer.
    expect(mother('dad')).toMatchObject({
      ...{ kind: 'mother', beside: [], asks: null },
      viewer: { personId: 'mum', line: ['mother'], partnerId: null },
    })
  })

  it('test_a_man_found_only_by_the_ending_that_may_be_a_married_name_is_not_offered', () => {
    const living = true
    const married = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          husband: {
            ...{ living, gender: 'male', father: 'hisPa', mother: 'hisMa' },
            ...{ givenName: 'Brundel', surname: 'Thorn Krell' },
          },
          hisPa: { born: 1940, givenName: 'Feldrin', surname: 'Thorn' },
          hisMa: { born: 1942, givenName: 'Marva', surname: 'Krell' },
          herPa: { gender: 'male', born: 1945, givenName: 'Anselm', surname: 'Wexby' },
        },
        { couples: [] }
      )
    )

    // She is the wife of one of them and the daughter-in-law of the other.
    expect(briefly(married, 'Quorina Wexby de Thorn')).toEqual(['father herPa'])
    expect(briefly(married, 'Quorina Wexby del Thorn')).toEqual(['father herPa'])
    // With no surname before it, it is her own.
    expect(briefly(married, 'Quorina de Thorn')).toEqual([
      'father husband',
      'father hisPa',
      'grandparents hisPa hisMa',
    ])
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

    expect(asked(familyOf(tree), 'Dorvan Glimworth Skrindle')).toEqual({
      suggestions: [],
      total: 0,
      page: 0,
    })
  })

  it('test_no_suggestion_carries_a_year', () => {
    const told = JSON.stringify(suggested('Dorvan Glimworth Skrindle'))

    expect(told).not.toMatch(/1[89]\d\d|20\d\d|year|birth|death/)
  })
})
