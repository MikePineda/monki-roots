import { annotateTree } from '@monkiroots/shared'
import {
  familyOfAbsentChild,
  familyOfRecordedVisitor,
  type GeneratedFamily,
} from '../../../testing/generated-families'
import { nameWords, tellingWords } from './name_words'
import { parentsMayBe, type ParentSuggestion } from './parent_suggestions'
import { MOST_TYPED_WORDS } from './typed_name'
import { VisitorFamily } from './visitor_family'

/** Of each kind; the same ones in every run. */
const FAMILIES = 3000

/** Why the rule does not hold for a family. Anything else is a failure. */
const EXCEPTIONS = {
  /** What comes after them is never read: the end of the name is not what was typed. */
  moreWordsThanAreRead: ({ typed }: GeneratedFamily) =>
    typed.split(/\s+/).length > MOST_TYPED_WORDS,
  /**
   * A field with two surnames, or with one of several words, and nothing in the tree that
   * tells where the first one ends, or relatives who tell it wrong.
   */
  surnameThatTheTreeMisreads: ({ firstSurnames }: GeneratedFamily, family: VisitorFamily) =>
    [...firstSurnames].some(([id, real]) => {
      const { first, isWhole } = family.namesOf(family.tree.graph.indexById.get(id)!)
      const surname = tellingWords(nameWords(real)).join(' ')
      return first.length > 0 && (isWhole || first.join(' ') !== surname)
    }),
  /** "Wexby viuda de Wexby": the ending is no part of the name, and Wexby is hers as well. */
  widowWithTheSurnameOfHerHusband: ({ typed, firstSurnames }: GeneratedFamily) =>
    typed.includes(' viuda ') && firstSurnames.get('self') === firstSurnames.get('partner'),
  /** The tree has another given name before hers, so it cannot say that the visitor is she. */
  visitorWhomTheTreeNamesOtherwise: ({ tree }: GeneratedFamily) =>
    tree.persons.some(({ id, givenName }) => id === 'self' && givenName?.startsWith('Ilsa ')),
  /** Nobody is their own father, and nothing tells of the mother: she has no surname there. */
  sonWithTheWholeNameOfHisFather: ({ tree, typed }: GeneratedFamily) =>
    tree.persons.some(({ id, displayName }) => id === 'father' && displayName === typed) &&
    tree.persons.some(({ id, surname }) => id === 'mother' && !surname),
}
type Exception = keyof typeof EXCEPTIONS

const idsOf = ({ person, partner }: ParentSuggestion) =>
  partner === null ? [person.id] : [person.id, partner.id]

/** Everything that is offered to whoever types the name of a family. */
const suggestedIn = (family: VisitorFamily, typed: string) =>
  parentsMayBe(family, {
    ...{ name: typed, side: 'unknown', limit: 1000, page: 0, thisYear: 2026, except: null },
  }).suggestions

/** The families of which the rule does not hold: by exception, and those that have none. */
function failures<F extends GeneratedFamily>(
  familyFrom: (seed: number) => F,
  holds: (family: F, found: ParentSuggestion[]) => boolean
) {
  const excepted: Partial<Record<Exception, number>> = {}
  const unexplained: string[] = []
  for (let seed = 1; seed <= FAMILIES; seed++) {
    const made = familyFrom(seed)
    const { tree, typed } = made
    const family = new VisitorFamily(annotateTree(tree), tree.rootPersonId)
    const found = suggestedIn(family, typed)
    if (holds(made, found)) continue
    const why = (Object.keys(EXCEPTIONS) as Exception[]).find((each) =>
      EXCEPTIONS[each](made, family)
    )
    if (why !== undefined) excepted[why] = (excepted[why] ?? 0) + 1
    // The seed makes the same family again; "!" is a whole answer in one press.
    else {
      const offered = found.map(
        (each) => `${each.kind} ${idsOf(each).join('+')}${each.viewer === null ? '' : '!'}`
      )
      const names = tree.persons.map(({ id, displayName }) => `${id}=${displayName}`)
      unexplained.push(`${seed}: "${typed}" | ${offered.join(', ')} | ${names.join(', ')}`)
    }
  }
  return { unexplained, excepted }
}

describe('the principle of "whose child are you?", on families made from a seed', () => {
  it('test_an_absent_child_always_finds_a_parent', () => {
    const lost = failures(familyOfAbsentChild, ({ parents }, found) =>
      found.some(
        (each) => each.kind !== 'grandparents' && idsOf(each).some((id) => parents.includes(id))
      )
    )

    expect(lost).toEqual({
      unexplained: [],
      excepted: { surnameThatTheTreeMisreads: 30, sonWithTheWholeNameOfHisFather: 1 },
    })
  })

  it('test_two_parents_whose_surnames_were_both_typed_are_always_offered_together', () => {
    const lost = failures(
      familyOfAbsentChild,
      ({ parents, isWhole }, found) =>
        !isWhole || found.some((each) => idsOf(each).join() === parents.join())
    )

    expect(lost).toEqual({ unexplained: [], excepted: { surnameThatTheTreeMisreads: 24 } })
  })

  it('test_how_often_an_absent_child_is_answered_in_one_press_and_how_often_asked', () => {
    // By a surname nobody can tell the father from his brother or from a brother of the
    // visitor, so some whole answers are wrong and wait for nobody to press them. More of those is a worse
    // rule, and so is a question where one press was enough: neither changes unseen.
    const real = { inOnePress: 0, asked: 0, notOffered: 0 }
    const wrongInOnePress: Record<string, number> = {}
    let onlyWrongInOnePress = 0
    for (let seed = 1; seed <= FAMILIES; seed++) {
      const { tree, typed, parents } = familyOfAbsentChild(seed)
      const found = suggestedIn(new VisitorFamily(annotateTree(tree), tree.rootPersonId), typed)
      const isReal = (each: ParentSuggestion) =>
        each.kind !== 'grandparents' && idsOf(each).every((id) => parents.includes(id))
      const theirs = found.filter(isReal)
      const isInOnePress = theirs.some(({ viewer }) => viewer !== null)
      real[isInOnePress ? 'inOnePress' : theirs.length > 0 ? 'asked' : 'notOffered']++
      const wrong = found.filter((each) => each.viewer !== null && !isReal(each))
      for (const each of wrong) {
        const who = idsOf(each).join('+')
        wrongInOnePress[who] = (wrongInOnePress[who] ?? 0) + 1
      }
      if (wrong.length > 0 && !isInOnePress) onlyWrongInOnePress++
    }

    expect({ real, wrongInOnePress, onlyWrongInOnePress }).toEqual({
      real: { inOnePress: 1477, asked: 1492, notOffered: 31 },
      wrongInOnePress: {
        ...{
          'uncle': 295,
          'sibling': 158,
          'other': 162,
          'grandpa+grandma': 13,
          'mumsDad+mumsMum': 2,
        },
      },
      onlyWrongInOnePress: 443,
    })
  })

  it('test_the_family_a_visitor_made_is_never_a_whole_answer', () => {
    const wrong = failures(
      familyOfRecordedVisitor,
      ({ made }, found) =>
        !found.some((each) => each.viewer !== null && idsOf(each).some((id) => made.includes(id)))
    )

    expect(wrong).toEqual({
      unexplained: [],
      excepted: {
        ...{ moreWordsThanAreRead: 11, surnameThatTheTreeMisreads: 9 },
        ...{ widowWithTheSurnameOfHerHusband: 3, visitorWhomTheTreeNamesOtherwise: 1 },
      },
    })
  })
})
