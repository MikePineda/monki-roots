import { annotateTree, type TreeData, type VisitorSide } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { visitingFamily } from '../../../testing/visiting-family'
import { isDescendantViewer } from '../tree/descendant_viewer'
import { DEVICE_VIEWER_ID } from '../tree/device_only_person'
import { whoMayBe } from './name_candidates'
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
/** A family whose ancestors have nobody recorded beside them. */
const lonely = familyOf(
  smallTree({
    root: {
      ...{ living: true, father: 'pa', mother: 'ma' },
      ...{ givenName: 'Zelpha', surname: 'Glimworth' },
    },
    pa: {
      gender: 'male',
      living: true,
      father: 'grandpa',
      givenName: 'Feldrin',
      surname: 'Tolland',
    },
    ma: { gender: 'female', living: true, mother: 'grandma', givenName: 'Fenna', surname: 'Wexby' },
    grandpa: {
      ...{ gender: 'male', born: 1930, died: 2000, father: 'greatGrandpa' },
      ...{ givenName: 'Anselm', surname: 'Ombravel' },
    },
    grandma: { gender: 'female', born: 1932, givenName: 'Petra', surname: 'Vexlantis' },
    greatGrandpa: { gender: 'male', born: 1900, givenName: 'Quimbo', surname: 'Krell' },
    uncle: {
      gender: 'male',
      living: true,
      father: 'grandpa',
      givenName: 'Yortu',
      surname: 'Krell',
    },
    brother: { gender: 'male', living: true, father: 'pa', givenName: 'Bartolo', surname: 'Krell' },
    stranger: { gender: 'male', living: true, givenName: 'Brundel', surname: 'Krell' },
    lateChild: {
      ...{ gender: 'male', living: true, born: 1990, father: 'greatGrandpa' },
      ...{ givenName: 'Tavrik', surname: 'Skrindle' },
    },
  })
)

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
      parentOrGrandparent: null,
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

  describe('somebody alone of the generation of the grandparents of the root', () => {
    it('test_a_grandfather_with_nobody_beside_him_is_offered_as_the_father_or_the_grandfather', () => {
      const [grandpa, ...others] = asked(lonely, 'Dorvan Ombravel').suggestions

      expect(grandpa).toMatchObject({
        ...{ kind: 'father', person: { id: 'grandpa' }, partner: null, beside: [] },
        // One press does not make him the father: his grandchild found him the same way.
        ...{ viewer: null, asks: null, said: ['father'] },
        parentOrGrandparent: {
          parent: { personId: 'grandpa', line: ['father'], partnerId: null },
          grandparent: {
            ...{ kind: 'descendant', personId: 'grandpa', steps: 2 },
            ...{ line: null, partnerId: null },
          },
        },
      })
      expect(isDescendantViewer(grandpa.parentOrGrandparent?.parent)).toBe(true)
      expect(others).toEqual([])
    })

    it('test_a_grandmother_with_nobody_beside_her_is_offered_as_the_mother_or_the_grandmother', () => {
      expect(asked(lonely, 'Dorvan Zzyzx Vexlantis').suggestions).toMatchObject([
        {
          ...{ kind: 'mother', person: { id: 'grandma' }, viewer: null, asks: null },
          parentOrGrandparent: {
            parent: { personId: 'grandma', line: ['mother'], partnerId: null },
            grandparent: { kind: 'descendant', personId: 'grandma', steps: 2, line: null },
          },
        },
      ])
    })

    it('test_older_generations_are_asked_the_same_and_younger_ones_are_a_whole_answer', () => {
      const either = (name: string) =>
        asked(lonely, name).suggestions.map(({ person, viewer, parentOrGrandparent }) =>
          [person.id, ...(viewer === null ? [] : ['whole'])]
            .concat(parentOrGrandparent === null ? [] : ['either'])
            .join(' ')
        )

      // The root's uncle and its brother, then a stranger; the father of the grandfather.
      expect(either('Dorvan Krell')).toEqual([
        ...['uncle whole', 'brother whole', 'stranger whole'],
        'greatGrandpa either',
      ])
    })

    it('test_somebody_too_young_for_a_grandchild_is_a_whole_answer_whatever_the_generation', () => {
      // A late child of the great-grandfather: of the generation of the grandparents.
      expect(asked(lonely, 'Dorvan Skrindle').suggestions).toMatchObject([
        {
          ...{ kind: 'father', person: { id: 'lateChild' }, parentOrGrandparent: null },
          viewer: { personId: 'lateChild', line: ['father'], partnerId: null },
        },
      ])
    })

    it('test_somebody_with_a_partner_beside_them_keeps_the_question_about_the_partner', () => {
      const mumsDad = suggested('Dorvan Ñandrél').find(({ person }) => person.id === 'mumsDad')

      expect(mumsDad).toMatchObject({
        ...{ kind: 'father', viewer: null, parentOrGrandparent: null },
        asks: { steps: 1, line: null },
      })
    })
  })

  describe('what is possible and what is likely, one rule at a time', () => {
    const living = true

    it('test_nobody_too_young_for_a_grown_grandchild_is_offered_as_a_grandparent', () => {
      const born = (year: number, gender: 'male' | 'female') => ({ living, gender, born: year })
      const beside = (one: string, other: string) => ({ person1Id: one, person2Id: other })
      const young = familyOf(
        smallTree(
          {
            root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
            // Old enough for a grown child, not for a grown grandchild: he, and then she.
            youngHim: { ...born(1990, 'male'), givenName: 'Brundel', surname: 'Ombravel' },
            her: { ...born(1960, 'female'), givenName: 'Marva', surname: 'Krell' },
            him: { ...born(1955, 'male'), givenName: 'Feldrin', surname: 'Ombravel' },
            youngHer: { ...born(1990, 'female'), givenName: 'Fenna', surname: 'Krell' },
            // Both old enough.
            old: { ...born(1950, 'male'), givenName: 'Anselm', surname: 'Ombravel' },
            oldHer: { ...born(1952, 'female'), givenName: 'Petra', surname: 'Krell' },
          },
          {
            couples: [
              { ...beside('youngHim', 'her'), marriage: null },
              { ...beside('him', 'youngHer'), marriage: null },
              { ...beside('old', 'oldHer'), marriage: null },
            ],
          }
        )
      )

      expect(briefly(young, 'Dorvan Ombravel')).toEqual([
        ...['father youngHim', 'father him', 'father old'],
        'grandparents old oldHer',
      ])
    })

    it('test_a_couple_of_whom_one_is_alive_comes_before_a_nearer_one_of_whom_nobody_is', () => {
      const widow = familyOf(
        smallTree(
          {
            root: { living, father: 'pa', givenName: 'Zelpha', surname: 'Ombravel Krell' },
            // Of the generation of the parents of the root, both dead.
            pa: {
              gender: 'male',
              born: 1950,
              died: 2010,
              givenName: 'Feldrin',
              surname: 'Ombravel',
            },
            ma: { gender: 'female', born: 1952, died: 2012, givenName: 'Fenna', surname: 'Krell' },
            // Tied to nobody: he is dead and she is alive.
            him: {
              gender: 'male',
              born: 1940,
              died: 2000,
              givenName: 'Brundel',
              surname: 'Ombravel',
            },
            her: { living, gender: 'female', givenName: 'Marva', surname: 'Krell' },
          },
          {
            couples: [
              { person1Id: 'pa', person2Id: 'ma', marriage: null },
              { person1Id: 'him', person2Id: 'her', marriage: null },
            ],
          }
        )
      )

      expect(
        briefly(widow, 'Dorvan Ombravel Krell').filter((one) => one.startsWith('couple'))
      ).toEqual(['couple him her', 'couple pa ma'])
    })

    it('test_of_two_living_relatives_the_one_born_last_comes_first', () => {
      const dated = (born: number | undefined) =>
        ({ living, gender: 'male', born, givenName: 'Brundel', surname: 'Ombravel' }) as const
      const two = familyOf(
        smallTree({
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          // The tree has them from the oldest on, and one of whom it has no date.
          undated: dated(undefined),
          older: dated(1950),
          younger: dated(1975),
        })
      )

      expect(briefly(two, 'Dorvan Ombravel')).toEqual([
        'father younger',
        'father older',
        'father undated',
      ])
    })

    it('test_somebody_alive_who_carries_the_whole_typed_name_is_not_their_own_parent', () => {
      const named = familyOf(
        smallTree({
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          // His father splits his surnames: "Ombravel" and "Krell".
          junior: {
            ...{ living, gender: 'male', father: 'senior' },
            ...{ givenName: 'Brundel', surname: 'Ombravel Krell' },
          },
          senior: { gender: 'male', born: 1940, givenName: 'Brundel', surname: 'Ombravel' },
          // One surname is all the tree has of him.
          single: { living, gender: 'male', givenName: 'Anselm', surname: 'Ombravel' },
        })
      )

      // Typed with both surnames it is he, or a namesake: neither is his own father.
      expect(briefly(named, 'Brundel Ombravel Krell')).toEqual(['father single', 'father senior'])
      expect(briefly(named, 'brundel   OMBRAVEL krell')).toEqual(['father single', 'father senior'])
      // With one surname he may be the father of a son called like him.
      expect(briefly(named, 'Brundel Ombravel')).toEqual([
        ...['father junior', 'father single'],
        'father senior',
      ])
      // Somebody of whom the tree has one surname is the father of a namesake too: a son
      // carries the first surname of his father, and that is all that was typed.
      expect(briefly(named, 'Anselm Ombravel')).toContain('father single')
      // The dead carry no visitor.
      expect(briefly(named, 'Brundel Ombravel')).toContain('father senior')
    })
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
      asked(family, 'Dorvan Ombravel Skrindle', 'unknown', { except }).suggestions.find(
        ({ person }) => person.id === 'farMum'
      )

    expect(mother(null)).toMatchObject({ kind: 'mother', beside: [{ id: 'farDad' }], viewer: null })
    // With nobody else beside her, she is a whole answer.
    expect(mother('farDad')).toMatchObject({
      ...{ kind: 'mother', beside: [], asks: null },
      viewer: { personId: 'farMum', line: ['mother'], partnerId: null },
    })
  })

  describe('a name that ends in "de" and a surname', () => {
    const living = true
    const man = { living, gender: 'male' } as const
    const woman = { living, gender: 'female' } as const
    const particles = familyOf(
      smallTree(
        {
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          morPa: { ...man, givenName: 'Bartolo', surname: 'de la Morplington' },
          krellMa: { ...woman, givenName: 'Nerea', surname: 'Krell' },
          rivPa: { ...man, givenName: 'Feldrin', surname: 'del Rivenlow' },
          wexPa: { ...man, givenName: 'Anselm', surname: 'Wexby' },
          tolMa: { ...woman, givenName: 'Petra', surname: 'Tolland' },
          wexAunt: { ...woman, givenName: 'Marva', surname: 'Wexby' },
        },
        {
          couples: [
            { person1Id: 'morPa', person2Id: 'krellMa', marriage: null },
            { person1Id: 'wexPa', person2Id: 'tolMa', marriage: null },
          ],
        }
      )
    )
    const onePress = (name: string) =>
      asked(particles, name).suggestions.map((one) =>
        one.viewer === null ? `${brief(one)}?` : brief(one)
      )

    it('test_a_surname_with_a_particle_finds_the_father_after_two_given_names_as_after_one', () => {
      const father = ['father morPa?', 'grandparents morPa krellMa?']

      expect(onePress('Ana de la Morplington')).toEqual(father)
      expect(onePress('Ana María de la Morplington')).toEqual(father)
      expect(onePress('José del Rivenlow')).toEqual(['father rivPa'])
      // After two given names it may as well be the surname of a husband.
      expect(onePress('José Luis del Rivenlow')).toEqual(['father rivPa?'])
    })

    it('test_a_surname_with_a_particle_and_a_second_one_find_the_couple_in_one_press', () => {
      // Found as the two parents, they are not offered as the grandparents too.
      const couple = ['couple morPa krellMa']

      expect(onePress('Ana de la Morplington Krell')).toEqual(couple)
      expect(onePress('Ana María de la Morplington Krell')).toEqual(couple)
    })

    it.each([
      'Luz María de Lourdes Wexby Tolland',
      'María de los Ángeles Wexby Tolland',
      'Rosa María de Guadalupe Wexby Tolland',
      'Luz Wexby Tolland',
    ])('test_a_given_name_that_ends_in_de_and_a_name_is_read_as_given_names: %s', (name) => {
      expect(onePress(name)).toEqual(['couple wexPa tolMa'])
    })

    it('test_a_given_name_that_ends_so_before_one_surname_finds_the_father_of_that_surname', () => {
      const found = onePress('José Luis de Jesús Wexby')

      // The father, with the question about who is beside him.
      expect(found).toContain('father wexPa?')
      expect(found).toEqual(onePress('José Luis Jesús Wexby'))
      // "de Jesús" may as well be a first surname that the tree does not have, and Wexby
      // then the mother's: she stays, beside the father, and never as a whole answer.
      expect(found).toEqual(['father wexPa?', 'mother wexAunt?', 'grandparents wexPa tolMa?'])
    })

    const married = (couples: [string, string][], wife = {}) =>
      familyOf(
        smallTree(
          {
            root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
            wife: { ...woman, givenName: 'Carla', surname: 'Wexby', ...wife },
            husband: {
              ...{ ...man, father: 'hisPa', mother: 'hisMa' },
              ...{ givenName: 'Brundel', surname: 'Thorn Krell' },
            },
            hisPa: { gender: 'male', born: 1940, givenName: 'Feldrin', surname: 'Thorn' },
            hisMa: { gender: 'female', born: 1942, givenName: 'Marva', surname: 'Krell' },
            herPa: { gender: 'male', born: 1945, givenName: 'Anselm', surname: 'Wexby' },
          },
          { couples: couples.map(([a, b]) => ({ person1Id: a, person2Id: b, marriage: null })) }
        )
      )
    const fathers = (of: VisitorFamily, name: string) =>
      briefly(of, name).filter((one) => one.startsWith('father'))

    it('test_the_husband_of_a_woman_whose_married_name_it_may_be_is_not_offered_as_her_father', () => {
      const wed = married([['wife', 'husband']])

      for (const name of ['Carla Wexby de Thorn', 'Carla Wexby del Thorn']) {
        expect(fathers(wed, name), name).toEqual(['father herPa'])
        // Neither he nor his father, as a parent or as a grandfather.
        expect(briefly(wed, name).join(), name).not.toMatch(/\b(husband|hisPa)\b/)
      }
      // With no surname before it, it is her own: he may be the father of a namesake.
      expect(fathers(wed, 'Carla de Thorn')).toEqual(['father husband', 'father hisPa'])
    })

    it('test_nobody_is_left_out_for_the_ending_alone', () => {
      const all = ['father husband', 'father herPa', 'father hisPa']

      // Nobody beside her, or she is not alive: the tree supports nothing.
      expect(fathers(married([]), 'Carla Wexby de Thorn')).toEqual(all)
      expect(
        fathers(
          married([['wife', 'husband']], { living: false, born: 1950 }),
          'Carla Wexby de Thorn'
        )
      ).toEqual(all)
      // A man called Carla Wexby is not her, and may be the father of whoever typed it.
      expect(
        fathers(married([['wife', 'husband']], { gender: 'male' }), 'Carla Wexby de Thorn')
      ).toEqual(['father wife', ...all])
      // Another woman of that name, of whom the tree has no husband called so.
      expect(fathers(married([['wife', 'husband']]), 'Marva Wexby de Thorn')).toEqual(all)
    })
  })

  describe('the family that somebody made is not the one they came from', () => {
    const living = true
    const him = { living, gender: 'male' } as const
    const her = { living, gender: 'female' } as const
    type Persons = Parameters<typeof smallTree>[0]
    const tree = (persons: Persons, ...couples: [string, string][]) =>
      familyOf(
        smallTree(
          { root: { living, givenName: 'Zelpha', surname: 'Glimworth' }, ...persons },
          { couples: couples.map(([a, b]) => ({ person1Id: a, person2Id: b, marriage: null })) }
        )
      )
    /** Each suggestion; one that is not a whole answer in one press ends in "?". */
    const offered = (of: VisitorFamily, name: string) =>
      asked(of, name).suggestions.map((one) =>
        one.viewer === null ? `${brief(one)}?` : brief(one)
      )
    const carla = { ...her, givenName: 'Carla', surname: 'Wexby' }
    const brundel = { ...him, givenName: 'Brundel', surname: 'Thorn' }

    it('test_a_wife_is_offered_neither_her_son_nor_the_parents_of_her_husband', () => {
      const wed = tree({
        wife: { ...carla, father: 'herPa' },
        husband: { ...brundel, father: 'hisPa', mother: 'hisMa' },
        son: { ...him, father: 'husband', mother: 'wife', givenName: 'Tavrik', surname: 'Thorn' },
        brother: { ...him, father: 'hisPa', givenName: 'Yortu', surname: 'Thorn' },
        herPa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
        hisPa: { ...him, givenName: 'Feldrin', surname: 'Thorn' },
        hisMa: { ...her, givenName: 'Marva', surname: 'Glim' },
      })

      for (const name of [
        'Carla Wexby de Thorn',
        'Carla Wexby del Thorn',
        // With both surnames of his: not even his two parents, whom both of them find.
        'Carla Wexby de Thorn Glim',
        'Carla Wexby viuda de Thorn',
        'Carla Wexby vda. de Thorn Glim',
      ]) {
        expect(offered(wed, name), name).toEqual(['father herPa'])
      }
    })

    it('test_the_two_parents_of_a_wife_are_found_by_her_own_two_surnames', () => {
      const wed = tree(
        {
          wife: { ...carla, father: 'herPa', mother: 'herMa' },
          herPa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
          herMa: { ...her, givenName: 'Petra', surname: 'Krell' },
          husband: brundel,
        },
        ['wife', 'husband']
      )

      expect(offered(wed, 'Carla Wexby Krell de Thorn')).toEqual(['couple herPa herMa'])
      // A second surname that the tree does not have takes nothing from her father.
      const half = tree(
        {
          wife: { ...carla, surname: 'Wexby Krell' },
          husband: brundel,
          herPa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
        },
        ['wife', 'husband']
      )
      expect(offered(half, 'Carla Wexby Krell de Thorn')).toEqual(['father herPa'])
    })

    it('test_a_woman_of_the_surname_of_the_husband_is_a_mother_only_with_a_question', () => {
      const wed = tree(
        {
          ...{ wife: carla, husband: brundel },
          daughter: { ...her, father: 'husband', mother: 'wife', givenName: 'Fenna' },
          sister: { ...her, givenName: 'Nerea', surname: 'Thorn' },
          herPa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
        },
        ['wife', 'husband']
      )

      expect(offered(wed, 'Carla Wexby de Thorn').sort()).toEqual([
        ...['father herPa', 'mother sister?'],
      ])
      // Even where nobody else is found.
      const alone = tree(
        {
          ...{ wife: carla, husband: brundel },
          sister: { ...her, givenName: 'Nerea', surname: 'Thorn' },
        },
        ['wife', 'husband']
      )
      expect(offered(alone, 'Carla Wexby de Thorn')).toEqual(['mother sister?'])
    })

    it.each([
      ['de la Torre', 'María Elena de la Torre'],
      ['del Río', 'María Elena del Río'],
      ['de León', 'María Elena de León'],
      ['de la Torre', 'María Elena de la Torre Morplington'],
    ])(
      'test_a_mother_without_a_surname_never_costs_a_daughter_her_father: %s, %s',
      (surname, name) => {
        const theirs = tree({
          mother: { ...her, givenName: 'María' },
          father: { ...him, givenName: 'Brundel', surname },
          brother: { ...him, father: 'father', mother: 'mother', givenName: 'Tavrik', surname },
        })

        expect(offered(theirs, name)).toContain('father father?')
      }
    )

    it.each([
      ['de Montes de Oca', 'Carla Wexby de Montes de Oca'],
      ['Ponce de León', 'Carla Wexby de Ponce de León'],
      ['Díaz de León', 'Carla Wexby Krell de Díaz de León'],
      ['Thorn', 'Carla Wexby de Thorn Glim'],
      ['Thorn', 'Carla Wexby Krell de Thorn Glim'],
      ['Thorn Glim', 'Carla Wexby de Thorn Glim'],
      ['Thorn Glim', 'Carla Wexby de Thorn'],
      ['Thorn', 'Carla Wexby viuda de Thorn'],
      ['Thorn', 'Carla Wexby Vda. de Thorn'],
    ])('test_a_husband_called_%s_is_never_the_father_of: %s', (surname, name) => {
      const wed = tree(
        {
          wife: { ...carla, mother: 'herMa' },
          husband: { ...brundel, surname },
          herMa: { ...her, givenName: 'Petra', surname: 'Krell' },
        },
        ['wife', 'husband']
      )

      expect(offered(wed, name).join()).not.toContain('husband')
      // And she finds herself.
      const mine = whoMayBe(wed, { name, side: 'unknown', limit: 8, page: 0 })
      expect(mine.candidates.map(({ person }) => person.id)).toEqual(['wife'])
    })

    it('test_a_widow_is_not_offered_a_husband_whom_the_tree_does_not_have_beside_her', () => {
      const apart = tree({ wife: carla, husband: brundel })

      expect(offered(apart, 'Carla Wexby viuda de Thorn').join()).not.toContain('husband')
    })

    it('test_whoever_is_found_by_a_second_surname_read_as_a_first_is_not_a_husband_or_a_son', () => {
      // Her own second surname is that of her husband: "Thorn" alone finds him and their son.
      const cousins = tree({
        wife: { ...carla, mother: 'herMa' },
        herMa: { ...her, givenName: 'Petra', surname: 'Thorn' },
        husband: brundel,
        son: { ...him, father: 'husband', mother: 'wife', givenName: 'Tavrik', surname: 'Thorn' },
        grandson: { ...him, father: 'son', givenName: 'Yortu', surname: 'Thorn' },
        stranger: { ...him, givenName: 'Dorvan', surname: 'Thorn' },
      })

      expect(offered(cousins, 'Carla Wexby Thorn')).toEqual(['mother herMa', 'father stranger?'])
    })

    it('test_a_husband_of_her_own_surname_is_no_father_of_hers', () => {
      // Two called Thorn: "Thorn" before the ending finds him as well.
      const same = tree({ wife: { ...carla, surname: 'Thorn' }, husband: brundel }, [
        'wife',
        'husband',
      ])

      // The two together are the parents of a namesake, and it is asked.
      expect(offered(same, 'Carla Thorn de Thorn')).toEqual(['couple husband wife?'])
      // Nor with another woman beside him who has her second surname.
      const twice = tree(
        {
          wife: { ...carla, surname: 'Thorn Krell' },
          husband: brundel,
          other: { ...her, givenName: 'Nerea', surname: 'Krell' },
        },
        ['wife', 'husband'],
        ['other', 'husband']
      )
      expect(offered(twice, 'Carla Thorn Krell de Thorn').join()).not.toContain('husband')
    })

    it('test_a_child_of_a_wife_who_has_her_surname_is_not_her_father', () => {
      const hugo = { ...him, mother: 'wife', givenName: 'Hugo', surname: 'Wexby' }
      const wed = tree({ wife: carla, husband: brundel, hugo }, ['wife', 'husband'])

      expect(offered(wed, 'Carla Wexby de Thorn')).toEqual([])
    })

    it('test_of_two_endings_that_the_tree_supports_the_first_ends_her_own_name', () => {
      // Two living women: "Carla Wexby", and "Carla Wexby de Montes" whose mother is Montes.
      const two = tree(
        {
          wife: carla,
          husband: { ...brundel, surname: 'de Montes de Oca' },
          other: { ...carla, surname: 'Wexby de Montes', father: 'pa', mother: 'ma' },
          otherHusband: { ...him, givenName: 'Yortu', surname: 'Oca' },
          pa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
          ma: { ...her, givenName: 'Petra', surname: 'Montes' },
          stranger: { ...him, givenName: 'Feldrin', surname: 'Montes' },
        },
        ['wife', 'husband'],
        ['other', 'otherHusband']
      )

      // With the last one "Montes" would be the first surname of a father.
      expect(offered(two, 'Carla Wexby de Montes de Oca').join()).not.toContain('stranger')
    })

    it('test_a_grandfather_with_nobody_beside_him_is_offered_when_the_only_father_is_a_son', () => {
      const line = tree({
        self: { ...him, mother: 'ma', givenName: 'Anselm', surname: 'Ombravel Krell' },
        ma: { ...her, givenName: 'Petra', surname: 'Krell' },
        son: { ...him, father: 'self', givenName: 'Tavrik', surname: 'Ombravel' },
        // Too old for a living child, not for a grandchild.
        elder: { gender: 'male', born: 1820, givenName: 'Quimbo', surname: 'Ombravel' },
      })

      expect(offered(line, 'Anselm Ombravel Krell')).toContain('grandparents elder?')
    })

    it('test_a_daughter_is_not_the_grandmother_of_whoever_has_the_whole_name', () => {
      const line = tree(
        {
          self: { ...carla, father: 'pa', mother: 'ma', surname: 'Wexby Krell' },
          pa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
          ma: { ...her, givenName: 'Petra', surname: 'Krell' },
          daughter: { ...her, mother: 'self', givenName: 'Fenna', surname: 'Thorn' },
          sonInLaw: { ...him, givenName: 'Dorvan', surname: 'Wexby' },
        },
        ['daughter', 'sonInLaw']
      )

      expect(offered(line, 'Carla Wexby Krell').join()).not.toContain('sonInLaw daughter')
      // By one surname they may be the grandparents of a namesake.
      expect(offered(line, 'Carla Wexby')).toContain('grandparents sonInLaw daughter?')
    })

    it('test_a_daughter_is_not_the_grandmother_of_her_mother_by_her_married_name', () => {
      const line = tree(
        {
          ...{ wife: carla, husband: brundel },
          daughter: { ...her, mother: 'wife', givenName: 'Fenna', surname: 'Krell' },
          sonInLaw: { ...him, givenName: 'Dorvan', surname: 'Wexby' },
        },
        ['wife', 'husband'],
        ['daughter', 'sonInLaw']
      )

      expect(offered(line, 'Carla Wexby de Thorn').join()).not.toContain('sonInLaw daughter')
    })

    it('test_the_daughter_of_a_wife_and_her_husband_are_a_couple_that_is_asked_about', () => {
      // Her mother is no Thorn: only as a married name can the whole one be hers.
      const line = tree(
        {
          wife: { ...carla, mother: 'herMa' },
          herMa: { ...her, givenName: 'Petra', surname: 'Krell' },
          husband: brundel,
          daughter: { ...her, mother: 'wife', givenName: 'Fenna', surname: 'Thorn' },
          sonInLaw: { ...him, givenName: 'Dorvan', surname: 'Wexby' },
        },
        ['wife', 'husband'],
        ['daughter', 'sonInLaw']
      )

      expect(offered(line, 'Carla Wexby de Thorn')).toContain('couple sonInLaw daughter?')
    })

    it.each([
      ['before', ['self', 'wife', 'pa', 'ma']],
      ['after', ['pa', 'ma', 'self', 'wife']],
    ])('test_a_couple_found_%s_that_of_the_visitor_is_asked_about_as_well', (_, order) => {
      const all: Persons = {
        self: { ...him, givenName: 'Anselm', surname: 'Ombravel' },
        wife: { ...her, givenName: 'Nerea', surname: 'Krell' },
        pa: { ...him, givenName: 'Dorvan', surname: 'Ombravel' },
        ma: { ...her, givenName: 'Petra', surname: 'Krell' },
      }
      const two = tree(
        Object.fromEntries(order.map((id) => [id, all[id]])),
        ['self', 'wife'],
        ['pa', 'ma']
      )

      expect(offered(two, 'Anselm Ombravel Krell').sort()).toEqual([
        ...['couple pa ma?', 'couple self wife?'],
      ])
    })

    it('test_nobody_is_their_own_grandmother', () => {
      // Two surnames in the record of the husband that nothing tells apart: he fits them both.
      const wed = tree(
        {
          self: { ...carla, father: 'pa', mother: 'ma', surname: 'Wexby Krell' },
          pa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
          ma: { ...her, givenName: 'Petra', surname: 'Krell' },
          husband: { ...him, father: 'hisPa', givenName: 'Dorvan', surname: 'Wexby Krell' },
          hisPa: { ...him, givenName: 'Feldrin', surname: 'Wexby Krell' },
        },
        ['self', 'husband']
      )

      expect(offered(wed, 'Carla Wexby Krell').join()).not.toContain('husband self')
    })

    it('test_a_partner_needs_both_surnames_of_a_child_of_the_two', () => {
      // Of the two typed surnames each time one is not what a child of theirs would have.
      const line = (hers: string) =>
        tree(
          {
            self: {
              ...him,
              father: 'pa',
              mother: 'ma',
              givenName: 'Anselm',
              surname: 'Ombravel Krell',
            },
            pa: { ...him, givenName: 'Dorvan', surname: 'Ombravel' },
            ma: { ...her, givenName: 'Petra', surname: 'Krell' },
            wife: { ...her, givenName: 'Nerea', surname: hers },
          },
          ['self', 'wife']
        )

      expect(offered(line('Krell'), 'Anselm Ombravel Krell')).toContain('couple self wife?')
      expect(offered(line('Thorn'), 'Anselm Ombravel Krell').join()).not.toContain('wife')
      // A husband with her own first surname: a child would be called Wexby Wexby.
      const wed = (his: string) =>
        tree(
          {
            self: { ...carla, mother: 'ma', surname: 'Wexby Krell' },
            ma: { ...her, givenName: 'Petra', surname: 'Krell' },
            husband: { ...him, givenName: 'Dorvan', surname: his },
          },
          ['self', 'husband']
        )
      expect(offered(wed('Wexby'), 'Carla Wexby Krell').join()).not.toContain('husband')
      // With her second one: a child would be called Krell Wexby.
      expect(offered(wed('Krell'), 'Carla Wexby Krell').join()).not.toContain('husband')
      // A wife who has only the end of his second surname: what is before it is not his first.
      const compound = tree(
        {
          self: { ...him, mother: 'ma', givenName: 'Anselm', surname: 'Ombravel' },
          ma: { ...her, father: 'herPa', givenName: 'Petra', surname: 'Thorn de Krell' },
          // Written the same, so it is one surname.
          herPa: { ...him, givenName: 'Feldrin', surname: 'Thorn de Krell' },
          wife: { ...her, givenName: 'Nerea', surname: 'Krell' },
        },
        ['self', 'wife']
      )
      expect(offered(compound, 'Anselm Ombravel Thorn de Krell').join()).not.toContain('wife')
    })

    it('test_a_man_who_types_his_whole_name_is_not_offered_his_sons_or_grandsons', () => {
      const line = tree({
        self: { ...him, mother: 'ma', givenName: 'Anselm', surname: 'Ombravel Krell' },
        ma: { ...her, givenName: 'Petra', surname: 'Krell' },
        son: { ...him, father: 'self', givenName: 'Tavrik', surname: 'Ombravel' },
        grandson: { ...him, father: 'son', givenName: 'Yortu', surname: 'Ombravel' },
        brother: { ...him, givenName: 'Dorvan', surname: 'Ombravel' },
      })

      expect(offered(line, 'Anselm Ombravel Krell').join()).not.toMatch(/\b(son|grandson)\b/)
      expect(offered(line, 'Anselm Ombravel Krell')).toContain('father brother')
    })

    describe('and a namesake loses no real parent by it', () => {
      it('test_a_daughter_called_like_her_mother_finds_her_father', () => {
        const theirs = (surname: string) =>
          tree(
            {
              mother: { ...her, mother: 'grandma', givenName: 'Carla', surname },
              grandma: { ...her, givenName: 'Petra', surname: 'Krell' },
              father: brundel,
            },
            ['mother', 'father']
          )

        expect(offered(theirs('Wexby'), 'Carla Thorn Wexby')).toContain('couple father mother')
        expect(offered(theirs('Wexby'), 'Carla Thorn')).toContain('father father?')
        // The mother has the very surname of the father.
        expect(offered(theirs('Thorn'), 'Carla Thorn')).toContain('father father?')
        expect(offered(theirs('Thorn'), 'Carla Thorn Thorn')).toContain('couple father mother')
        // The other way round these are the surnames of the mother herself, and it is asked.
        expect(offered(theirs('Wexby Thorn'), 'Carla Thorn Wexby')).toContain(
          'couple father mother?'
        )
      })

      it('test_a_grandson_called_like_his_grandfather_finds_his_father', () => {
        const line = (surname: string) =>
          tree({
            grandpa: { ...him, givenName: 'Anselm', surname },
            father: { ...him, father: 'grandpa', givenName: 'Tavrik', surname },
          })

        expect(offered(line('Ombravel'), 'Anselm Ombravel')).toContain('father father?')
        expect(offered(line('Ombravel'), 'Anselm Ombravel Krell')).toContain('father father?')
        // One surname of several words, which nobody could split.
        expect(offered(line('Ponce de León'), 'Anselm Ponce de León')).toContain('father father?')
      })

      it('test_a_son_called_wholly_like_his_father_finds_his_mother', () => {
        const same = tree(
          {
            father: { ...him, mother: 'grandma', givenName: 'Anselm', surname: 'Ombravel Krell' },
            grandma: { ...her, givenName: 'Petra', surname: 'Krell' },
            mother: { ...her, givenName: 'Nerea', surname: 'Krell' },
          },
          ['father', 'mother']
        )

        expect(offered(same, 'Anselm Ombravel Krell')).toContain('couple father mother?')
      })

      it('test_a_daughter_whose_name_reads_as_the_married_one_of_her_mother_finds_them_both', () => {
        const cousins = tree(
          {
            grandpa: { ...him, givenName: 'Feldrin', surname: 'de la Vorn' },
            grandma: { ...her, givenName: 'Marva', surname: 'de la Vorn' },
            father: { ...brundel, father: 'grandpa', mother: 'grandma', surname: 'de la Vorn' },
            mother: { ...carla, surname: 'de la Vorn' },
          },
          ['father', 'mother'],
          ['grandpa', 'grandma']
        )
        const found = offered(cousins, 'Carla de la Vorn de la Vorn')

        expect(found).toContain('couple father mother?')
        // The parents of the father fit it as well: nobody comes in one press.
        expect(found.every((one) => one.endsWith('?'))).toBe(true)
      })

      it('test_beside_a_couple_of_the_whole_name_the_married_reading_only_asks', () => {
        const two = tree(
          {
            ...{ wife: carla, husband: brundel },
            wexPa: { ...him, givenName: 'Anselm', surname: 'Wexby' },
            thornMa: { ...her, givenName: 'Nerea', surname: 'Thorn' },
            otherWexby: { ...him, givenName: 'Dorvan', surname: 'Wexby' },
          },
          ['wife', 'husband'],
          ['wexPa', 'thornMa']
        )

        expect(offered(two, 'Carla Wexby de Thorn').sort()).toEqual([
          ...['couple wexPa thornMa', 'father otherWexby?'],
        ])
      })

      it('test_a_mother_is_found_where_the_record_of_the_father_has_two_surnames_as_one', () => {
        // Nobody splits "Skrin de la Vorn": the father of the father is written the same.
        const same = tree(
          {
            grandpa: { ...him, givenName: 'Feldrin', surname: 'Skrin de la Vorn' },
            father: { ...brundel, father: 'grandpa', surname: 'Skrin de la Vorn' },
            mother: { ...her, givenName: 'Nerea', surname: 'de la Vorn' },
          },
          ['father', 'mother']
        )

        expect(offered(same, 'Brundel Skrin de la Vorn')).toContain('mother mother?')
      })

      it('test_only_who_is_beside_the_namesake_makes_the_exception_of_a_couple', () => {
        const line = tree(
          {
            self: { ...him, mother: 'ma', givenName: 'Anselm', surname: 'Ombravel Krell' },
            ma: { ...her, givenName: 'Petra', surname: 'Krell' },
            // His daughter has the surname of his mother, and he no partner of that name.
            daughter: { ...her, father: 'self', givenName: 'Fenna', surname: 'Krell' },
            wife: { ...her, givenName: 'Nerea', surname: 'Thorn' },
          },
          ['self', 'wife']
        )

        expect(offered(line, 'Anselm Ombravel Krell').join()).not.toMatch(/\b(daughter|wife)\b/)
      })

      it('test_a_grandson_finds_his_two_grandparents_by_one_surname', () => {
        const old = tree(
          {
            grandpa: { ...him, givenName: 'Anselm', surname: 'Ombravel' },
            grandma: { ...her, givenName: 'Petra', surname: 'Krell' },
          },
          ['grandpa', 'grandma']
        )

        expect(offered(old, 'Anselm Ombravel')).toContain('grandparents grandpa grandma?')
      })
    })
  })

  it('test_a_parent_found_by_the_ending_of_what_may_be_a_married_name_comes_with_a_question', () => {
    const living = true
    const one = (surname: string, gender: 'male' | 'female' = 'male') =>
      familyOf(
        smallTree({
          root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
          son: { living, gender, givenName: 'Tavrik', surname },
          // The tree has another given name before hers: nothing says that she typed it.
          her: { living, gender: 'female', givenName: 'Ilsa Carla', surname: 'Wexby' },
        })
      )
    const isWhole = (of: VisitorFamily, name: string) => {
      const { suggestions } = asked(of, name)
      expect(suggestions.map(({ person }) => person.id)).toEqual(['son'])
      return suggestions[0].viewer !== null
    }

    const thorn = one('Thorn')
    expect(isWhole(thorn, 'Carla Wexby de Thorn')).toBe(false)
    expect(isWhole(thorn, 'Carla Wexby de Thorn Glim')).toBe(false)
    expect(isWhole(thorn, 'Ana Lucía de Thorn')).toBe(false)
    expect(isWhole(one('Thorn', 'female'), 'Carla Krell de Thorn')).toBe(false)
    // Without the "de", or right after one given name, it is the surname of whoever typed it.
    expect(isWhole(thorn, 'Ana Lucía Thorn')).toBe(true)
    expect(isWhole(thorn, 'Ana de Thorn')).toBe(true)
    expect(isWhole(thorn, 'Ana de Thorn Krell')).toBe(true)
  })

  it('test_without_a_married_name_a_reading_as_good_as_that_of_the_couple_is_an_answer_too', () => {
    const living = true
    const two = smallTree(
      {
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        pa: { living, gender: 'male', givenName: 'Anselm', surname: 'Skrin' },
        ma: { living, gender: 'female', givenName: 'Nerea', surname: 'Vorn' },
        // One surname of two words, that of his father too.
        other: {
          ...{ living, gender: 'male', father: 'elder' },
          ...{ givenName: 'Dorvan', surname: 'Skrin de la Vorn' },
        },
        elder: { gender: 'male', born: 1700, givenName: 'Quimbo', surname: 'Skrin de la Vorn' },
      },
      { couples: [{ person1Id: 'pa', person2Id: 'ma', marriage: null }] }
    )

    expect(
      asked(familyOf(two), 'Carla Skrin Vorn').suggestions.map(
        (one) => `${brief(one)}${one.viewer === null ? '?' : ''}`
      )
    ).toEqual(['couple pa ma', 'father other'])
  })

  it('test_a_relative_of_whom_the_name_only_may_be_comes_with_a_question', () => {
    const living = true
    const line = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        // One surname on record and nobody to check the second: he may be the visitor.
        self: { living, gender: 'male', givenName: 'Anselm', surname: 'Ombravel' },
        son: { living, gender: 'male', father: 'self', givenName: 'Tavrik', surname: 'Ombravel' },
        brother: { living, gender: 'male', givenName: 'Dorvan', surname: 'Ombravel' },
      })
    )

    expect(
      asked(line, 'Anselm Ombravel Krell').suggestions.map(
        ({ person, viewer }) => `${person.id}${viewer === null ? '?' : ''}`
      )
    ).toEqual(['self?', 'son?', 'brother'])
  })

  it('test_a_parent_whom_only_a_weaker_reading_finds_comes_with_the_question', () => {
    const living = true
    const man = { living, gender: 'male' } as const
    const two = familyOf(
      smallTree({
        root: { living, givenName: 'Zelpha', surname: 'Glimworth' },
        krell: { ...man, givenName: 'Brundel', surname: 'Krell' },
        wexby: { ...man, givenName: 'Anselm', surname: 'Wexby' },
      })
    )
    const press = (name: string) =>
      asked(two, name).suggestions.map(({ person, viewer, asks }) =>
        [person.id, viewer === null ? 'asks' : 'whole', asks?.steps ?? ''].join(' ').trim()
      )

    // Krell and Wexby are both surnames here: the first is the father's, and with "Krell"
    // for a given name the man called Wexby is a far guess.
    expect(press('Dorvan Krell Wexby')).toEqual(['krell whole', 'wexby asks 1'])
    // A second surname that the tree does not have takes nothing from the father.
    expect(press('Dorvan Krell Zandrobar')).toEqual(['krell whole'])
    expect(press('José Luis de Jesús Wexby')).toEqual(['wexby whole'])
  })

  it('test_exactly_one_of_an_answer_and_a_question_comes_with_each_suggestion', () => {
    const all = [
      ...suggested('Dorvan Glimworth Skrindle'),
      ...suggested('Dorvan Glimworth Zandrobar'),
      ...suggested('Dorvan Fizzlemoor Skrindle'),
      ...asked(lonely, 'Dorvan Ombravel Vexlantis').suggestions,
    ]

    expect(all.length).toBeGreaterThan(10)
    expect(all.some(({ parentOrGrandparent }) => parentOrGrandparent !== null)).toBe(true)
    for (const { viewer, asks, parentOrGrandparent: either, said } of all) {
      expect([viewer, asks, either].filter((one) => one !== null)).toHaveLength(1)
      if (viewer !== null) expect(viewer.line).toEqual(said)
      if (asks !== null) expect(asks.steps).toBe(said.length)
      if (either !== null) expect([either.parent.line, either.grandparent.steps]).toEqual([said, 2])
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
