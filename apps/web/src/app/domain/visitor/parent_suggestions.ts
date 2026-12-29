import { NO_PERSON, type VisitorSide } from '@monkiroots/shared'
import type { DescendantInvitation } from '../invitation/invitation_address'
import type { DescendantLine, LineStep } from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import { personRef, type PersonRef } from '../tree/person_ref'
import { NO_GENERATION } from './generations_from_root'
import { marriedReading } from './married_reading'
import { nameWords } from './name_words'
import { MAY_BE_OWN, NOT_A_GRANDMOTHER, NOT_A_PARENT, ownFamily } from './own_family'
import {
  AS_GRANDPARENT,
  IS_LIVING,
  IS_MALE,
  surnameRoles,
  type PossibleParents,
  type SurnameRoles,
} from './possible_parents'
import { RankedPages } from './ranked_pages'
import { childRows } from './rows_beside'
import { isOnSide } from './side_members'
import type { TypedName } from './typed_name'
import type { VisitorFamily } from './visitor_family'
import { weakest, weighedReadings } from './weighed_readings'
import { withoutWidowhood } from './widow_name'

/** How many relatives are named to tell a suggestion from another with the same names. */
const RELATIVES_NAMED = 4

/**
 * Whose child a visitor may be: the two parents at once, one parent (`parent` where the
 * tree does not know whether they are a man or a woman), or the parents of the father.
 */
export const SUGGESTION_KINDS = ['couple', 'father', 'mother', 'parent', 'grandparents'] as const

export type SuggestionKind = (typeof SUGGESTION_KINDS)[number]

/** "Are you a child of these two?": persons of the tree whom a typed name points at. */
export interface ParentSuggestion {
  kind: SuggestionKind
  /** The father of a couple, the one parent, or the father's father. */
  person: PersonRef
  /** The mother of a couple, or the father's mother when the tree has her beside him. */
  partner: PersonRef | null
  /**
   * Whoever else the tree has beside a parent alone, less `except`: what tells them from
   * a namesake.
   */
  beside: PersonRef[]
  /** Some of the children the tree has of them, of both when they are two. */
  children: PersonRef[]
  /** On the side that was chosen; `false` for everybody when none was. */
  onSide: boolean
  /**
   * What choosing it means when nothing is left to ask: the viewer to draw the tree from
   * (`TreeStore.chooseDescendantOf`), and one press is the whole answer.
   */
  viewer: DescendantViewer | null
  /**
   * What is still to ask when something is: the question of a link that says how far
   * below and not through whom (`{ kind: 'invitedDescendant', of: asks }`), whose answer
   * is the viewer.
   */
  asks: DescendantInvitation | null
  /**
   * Set where the tree cannot say how far above the visitor they are: somebody found as
   * a parent, with nobody beside them, who is of the generation of the grandparents of
   * the root or older. They may be the parent or the grandparent, and the screen asks
   * which ("your father or your grandfather?") before anything else: `parent` is the
   * whole answer for the first, `grandparent` what is still to ask for the second (through
   * which child of theirs). Exactly one of `viewer`, `asks` and this is set.
   */
  parentOrGrandparent: { parent: DescendantViewer; grandparent: DescendantInvitation } | null
  /** What the typed name says of the way up, for the screen that asks: a hint, never an answer. */
  said: DescendantLine
}

/** What `parentsMayBe` is asked: the name, the side and the page, and what only it needs. */
export interface ParentsAsked extends TypedName {
  /** Nothing here looks at a clock. */
  thisYear: number
  /**
   * Somebody who is never offered: whoever the visitor has just said they are, or was
   * shown as. `null` for nobody; an id the tree does not have leaves nobody out.
   */
  except: string | null
}

export interface ParentsMayBe {
  /** One page of them, the likeliest first (`parentsMayBe`). */
  suggestions: ParentSuggestion[]
  /** How many there are in all, on every page. */
  total: number
  /** The page this is, from 0: the next one is asked while `total` says there is more. */
  page: number
}

/** What was found, before anybody is named: who, as what, and how likely. */
interface Found {
  kind: SuggestionKind
  person: number
  partner: number
  onSide: boolean
  /** What the surname that found a parent alone says they are. */
  said: LineStep
  /** Whether a parent alone could as well be the grandparent (`parentOrGrandparent`). */
  orGrandparent: boolean
  /** Another reading, or who the visitor may be, speaks against it: it comes with a question. */
  isDoubtful: boolean
}

/** The generation of the parents of the root, counted from it, and that of its grandparents. */
const PARENTS = 1
const GRANDPARENTS = 2
/** As far as a generation counts: further ones, and nobody tied to the root, are all far. */
const FAR = 255

/**
 * For somebody the tree does not have, from their typed full name, in the Hispanic order:
 * the first surname is the first of the father, the second the first of the mother. Each
 * reading of the name (`weighedReadings`) is tried against the surnames of whoever could
 * have an adult child alive (`possibleParents`), and every reading that finds somebody
 * is kept.
 *
 * What is POSSIBLE is wide, so that nobody real is left out:
 *
 * - a couple of the tree, as two parents of a child or as partners, whose man carries the
 *   typed first surname and whose woman the second: both parents in one answer;
 * - where a reading finds no such couple, each person who could be the father by the
 *   first surname, or the mother by the second, unless another reading found them in a
 *   couple;
 * - every man of the first surname who could be a grandfather, with each woman the tree
 *   has beside him who could be a grandmother: the first surname goes from father to
 *   father, so they may be the parents of the father. They are offered beside the
 *   parents, not instead of them. A
 *   man with nobody beside him is offered so only when no man of the surname could be the
 *   father, and a couple found as the two parents is not offered as grandparents too.
 *
 * Who is never offered: a woman as a father or a man as a mother; and `except`.
 *
 * Who is offered only as one of a couple that both surnames of the whole typed name find:
 * a living person whose name this is, with their partners, children and grandchildren,
 * unless a child of theirs could be called so (`ownFamily`); and so a woman whose married
 * name it may be, with her husband ("Carla Wexby de Thorn", where the tree has a living
 * Carla Wexby beside a man called Thorn: `marriedReading`). With her no first surname is
 * read inside the ending, so neither his parents nor his sons are offered as hers. Nobody
 * is left out for the ending alone: "de la Morplington", "del Rivenlow" and "de Jesús"
 * are words of a name, read in every way. The couple itself is always offered: "Carla de
 * la Vorn de la Vorn" may be the wife of the tree or her daughter, and only she knows.
 *
 * What is LIKELY is the order, and the answer comes in pages of it:
 *
 * 1. the kind: a couple, then a parent alone, then grandparents;
 * 2. the living first: of two couples with the same surnames, the one of 1850 is found
 *    by the same rule and is nobody's parent today;
 * 3. the generation: how near they are to that of the parents of the root, or of its
 *    grandparents for grandparents. A visitor is alive, as the root is;
 * 4. the chosen side first. It sits here, below what the tree knows and above the year:
 *    the side is what the visitor said and is often a guess, so it never puts somebody of
 *    another century above a living relative; but among relatives of one generation it
 *    says more than who was born a year later, which would otherwise decide every time;
 * 5. born most recently, and whoever nothing dates last;
 * 6. the order of the tree.
 *
 * Nothing the surname cannot tell is made up. A parent alone who has somebody beside
 * them, and every grandparent, leave a question (`asks`): whether the visitor descends
 * from that partner too, and through which child. So does everybody whose gender the tree
 * does not know, alone or in a couple: one press never makes them a father or a mother.
 * So does a parent alone whom only a weaker reading of the name finds: one that leaves more
 * of its words unexplained than another that finds somebody (`weighedReadings`). So does
 * one found only by a surname that stands where that of a husband would, whether the tree
 * has such a couple or not. So does everybody who may be the visitor or of the family they
 * made, and with a couple of these everybody else: the name is of two persons, and one
 * press must not choose. And beside a couple of the whole name, whoever else a married
 * name finds.
 * And a parent alone, with nobody beside them, who is nearer to the generation of the
 * grandparents of the root than to that of its parents and could be a grandparent, may be
 * either: the surname of a grandfather is that of his son, so his grandchild finds him the
 * same way (`parentOrGrandparent`).
 *
 * Only the page that is asked for is put in order and named: it costs the same whatever
 * its number, and a page past the end is empty.
 */
export function parentsMayBe(family: VisitorFamily, asked: ParentsAsked): ParentsMayBe {
  const { graph } = family.tree
  const page = Math.max(0, asked.page)
  if (!family.takesOutsiders) return { suggestions: [], total: 0, page }
  const possible = family.possibleParents(asked.thisYear)
  const { can, traits } = possible
  const words = withoutWidowhood(nameWords(asked.name))
  const except =
    asked.except === null ? NO_PERSON : (graph.indexById.get(asked.except) ?? NO_PERSON)
  const { persons } = graph
  // What is known of each person in this answer. Only numbers are read and written for
  // the thousands a name may find, and nothing is made for them.
  const marks = new Uint8Array(persons.length)
  const married = marriedReading(family, words)
  const own = ownFamily(family, possible, words, married)
  if (except !== NO_PERSON) marks[except] = LEFT_OUT
  const rankOf = (step: number, person: number, partner: number) =>
    likelihood(family, possible, asked.side, step, person, partner)
  /** Two persons and what the surname said of the first, as one number: `Found`, less what `rank` says. */
  const size = persons.length + 1
  const codeOf = (person: number, partner: number, said: LineStep) =>
    ((person * size + partner + 1) * 2 + (said === 'mother' ? 1 : 0)) as number

  const pairKey = (a: number, b: number) => Math.min(a, b) * size + Math.max(a, b)
  /** Each couple once, whichever reading found it: its rank and its code. */
  const couples = new Map<number, [rank: number, code: number]>()
  /** Those that both surnames of the whole typed name find, married or not. */
  const byWholeName = new Set<number>()
  /** One of these may be the visitor with their partner, or the parents of a namesake. */
  let isOwnCouple = false
  /** Everybody else as numbers: nothing is made for the thousands a page does not show. */
  const [alone, aloneRanks, grand, grandRanks]: number[][] = [[], [], [], []]
  /** In which reading somebody was last found as a possible mother: a name has fewer than 256. */
  const motherIn = new Uint8Array(persons.length)
  const isMarried = married.wives.size > 0
  const isSurname = (surname: string) => possible.byFirstSurname.has(surname)
  /**
   * The fewest words left unexplained by a reading that found each parent alone, and by
   * any that found somebody: a wife of the tree is found by her married name.
   */
  const unexplained = new Uint8Array(persons.length).fill(255)
  let fewest = isMarried ? weakest(words) - 1 : 255
  let reading = 0
  for (const read of weighedReadings(words, married.endingFrom, isSurname)) {
    const { first, second } = read
    reading++
    const { men, fathers } = surnameRoles(possible, first)
    const { mothers } = second === '' ? NOBODY : surnameRoles(possible, second)
    for (const mother of mothers) if ((marks[mother] & LEFT_OUT) === 0) motherIn[mother] = reading
    let [together, mayBeFather] = [0, false]
    for (const father of fathers) {
      if ((marks[father] & LEFT_OUT) !== 0) continue
      mayBeFather ||= (own[father] & NOT_A_PARENT) === 0
      for (const mother of family.besideOf(father)) {
        if (motherIn[mother] !== reading) continue
        const both = own[father] | own[mother]
        // By a part of the name only: she is not the child of her own husband.
        if (!read.isOfWholeName && (both & NOT_A_PARENT) !== 0) continue
        together++
        fewest = Math.min(fewest, read.unexplained)
        const key = pairKey(father, mother)
        const { mayBeHusbands } = read
        // Both surnames are the one a husband may have: he and his wife fit the name too.
        if (mayBeHusbands.first && mayBeHusbands.second) isOwnCouple = true
        if (read.isOfWholeName) {
          byWholeName.add(key)
          isOwnCouple ||= (both & MAY_BE_OWN) !== 0
        }
        if (couples.has(key)) continue
        couples.set(key, [rankOf(COUPLE, father, mother), codeOf(father, mother, 'father')])
      }
    }
    if (together === 0) {
      const one = (row: number, said: LineStep) => {
        if ((marks[row] & LEFT_OUT) !== 0 || (own[row] & NOT_A_PARENT) !== 0) return
        fewest = Math.min(fewest, read.unexplained)
        unexplained[row] = Math.min(unexplained[row], read.unexplained)
        const { mayBeHusbands } = read
        if (!(said === 'father' ? mayBeHusbands.first : mayBeHusbands.second)) marks[row] |= PLAINLY
        if ((marks[row] & ALONE_SEEN) !== 0) return
        marks[row] |= ALONE_SEEN
        alone.push(codeOf(row, NO_PERSON, said))
        aloneRanks.push(rankOf(ALONE, row, NO_PERSON))
      }
      for (const father of fathers) one(father, 'father')
      for (const mother of mothers) one(mother, 'mother')
    }
    for (const grandfather of men) {
      // Each man once: left out, or already offered with her or alone.
      if ((marks[grandfather] & (LEFT_OUT | WITH_HER | ALONE_TOO)) !== 0) continue
      if ((own[grandfather] & NOT_A_PARENT) !== 0) continue
      if ((can[grandfather] & AS_GRANDPARENT) === 0) continue
      // With each woman beside him, read once; alone when nobody is, and no man could be the father.
      let beside = 0
      for (const grandmother of family.besideOf(grandfather)) {
        const cannot =
          (can[grandmother] & AS_GRANDPARENT) === 0 ||
          (marks[grandmother] & LEFT_OUT) !== 0 ||
          (own[grandmother] & NOT_A_GRANDMOTHER) !== 0
        if (cannot || (traits[grandmother] & IS_MALE) !== 0) continue
        beside++
        fewest = Math.min(fewest, read.unexplained)
        grand.push(codeOf(grandfather, grandmother, 'father'))
        grandRanks.push(rankOf(GRAND, grandfather, grandmother))
      }
      if (beside > 0) marks[grandfather] |= WITH_HER
      if (beside === 0 && !mayBeFather) {
        marks[grandfather] |= ALONE_TOO
        fewest = Math.min(fewest, read.unexplained)
        grand.push(codeOf(grandfather, NO_PERSON, 'father'))
        grandRanks.push(rankOf(GRAND, grandfather, NO_PERSON))
      }
    }
  }

  const likeliest = new RankedPages()
  for (const [key, [rank, code]] of couples) {
    marks[Math.floor(key / size)] |= IN_COUPLE
    marks[key % size] |= IN_COUPLE
    likeliest.offer(rank, code)
  }
  const personOf = (code: number) => Math.floor(code / 2 / size)
  const partnerOf = (code: number) => (Math.floor(code / 2) % size) - 1
  // Whoever was found with the other parent is not offered alone as well, nor the two as grandparents.
  for (let at = 0; at < alone.length; at++) {
    if ((marks[personOf(alone[at])] & IN_COUPLE) === 0) likeliest.offer(aloneRanks[at], alone[at])
  }
  for (let at = 0; at < grand.length; at++) {
    const [person, partner] = [personOf(grand[at]), partnerOf(grand[at])]
    const isCouple =
      couples.size > 0 && partner !== NO_PERSON && couples.has(pairKey(person, partner))
    if (!isCouple) likeliest.offer(grandRanks[at], grand[at])
  }
  const count = Math.max(0, asked.limit)
  const suggestions = likeliest.page(page * count, count).map(({ rank, code }) => {
    const [step, person] = [Math.floor(rank / STEP), personOf(code)]
    const said = code % 2 === 1 ? 'mother' : 'father'
    const alone = persons[person].gender === 'unknown' ? 'parent' : said
    const kind = step === COUPLE ? 'couple' : step === GRAND ? 'grandparents' : alone
    const onSide = Math.floor(rank / SIDE) % 2 === 0
    // Alone, and as near to the grandparents of the root as to nobody younger: either.
    const orGrandparent =
      step === ALONE &&
      (can[person] & AS_GRANDPARENT) !== 0 &&
      isOfGrandparents(family.generations[person])
    const partner = partnerOf(code)
    const mayBeOwn = (own[person] | (partner === NO_PERSON ? 0 : own[partner])) & MAY_BE_OWN
    const isDoubtful =
      isOwnCouple ||
      mayBeOwn !== 0 ||
      (step === ALONE && (unexplained[person] > fewest || (marks[person] & PLAINLY) === 0)) ||
      // Two readings of one name, each with parents of its own: only the whole name's stand.
      (isMarried && byWholeName.size > 0 && !byWholeName.has(pairKey(person, partner)))
    const found: Found = {
      ...{ kind, person, partner, onSide, said, orGrandparent, isDoubtful },
    }
    return suggestion(family, found, except)
  })
  return { suggestions, total: likeliest.total, page }
}

const NOBODY: SurnameRoles = { men: [], fathers: [], mothers: [] }
/** The kinds in their order: the first part of the rank. */
const [COUPLE, ALONE, GRAND] = [0, 1, 2]
/**
 * What an answer marks of a person: never offered; found as a parent alone; offered as a
 * grandfather with whoever is beside him, or alone; found in a couple; found
 * alone by a surname that is not where a husband's would be.
 */
const [LEFT_OUT, ALONE_SEEN, WITH_HER, ALONE_TOO, IN_COUPLE, PLAINLY] = [1, 2, 4, 8, 16, 32]
/** What each part of a rank is worth: 4096 ages, 2 sides, 256 distances, 2 kinds of life. */
const SIDE = 4096
const STEP = SIDE * 2 * 256 * 2

/** The order of `parentsMayBe` as one number, the likeliest the lowest. */
function likelihood(
  { generations, sides }: VisitorFamily,
  { bornAgo, traits }: PossibleParents,
  side: VisitorSide,
  step: number,
  person: number,
  partner: number
): number {
  const theirs = step === GRAND ? GRANDPARENTS : PARENTS
  let living = traits[person] & IS_LIVING
  let apart = generationsApart(generations[person], theirs)
  let ago = bornAgo[person]
  let onSide = isOnSide(sides, person, side)
  if (partner !== NO_PERSON) {
    living |= traits[partner] & IS_LIVING
    apart = Math.min(apart, generationsApart(generations[partner], theirs))
    ago = Math.min(ago, bornAgo[partner])
    onSide ||= isOnSide(sides, partner, side)
  }
  return (((step * 2 + (living === 0 ? 1 : 0)) * 256 + apart) * 2 + (onSide ? 0 : 1)) * SIDE + ago
}

function generationsApart(generation: number, from: number): number {
  return generation === NO_GENERATION ? FAR : Math.min(FAR, Math.abs(generation - from))
}

/**
 * Whether somebody is of the generation of the grandparents of the root or of an older
 * one, by the nearness that orders the answer: nearer to that generation than to the one
 * of its parents. Nobody whom nothing ties to the root is.
 */
function isOfGrandparents(generation: number): boolean {
  return generationsApart(generation, GRANDPARENTS) < generationsApart(generation, PARENTS)
}

function suggestion(
  family: VisitorFamily,
  { kind, person, partner, onSide, said: step, orGrandparent, isDoubtful }: Found,
  except: number
): ParentSuggestion {
  const { graph } = family.tree
  const ref = (row: number) => personRef(graph.persons[row])
  const isKnown = (row: number) => row === NO_PERSON || graph.persons[row].gender !== 'unknown'
  const personId = graph.persons[person].id
  // Whoever is left out is not asked about as the other parent either.
  const beside = family.besideOf(person).filter((row) => row !== except)
  const said: DescendantLine = kind === 'grandparents' ? ['father', 'father'] : [step]
  // Both parents were found, or nobody is beside the one, and the tree knows who is the
  // father and who the mother: nothing is left to ask.
  const isWhole =
    kind === 'couple'
      ? isKnown(person) && isKnown(partner)
      : (kind === 'father' || kind === 'mother') && beside.length === 0
  const partnerId = partner === NO_PERSON ? null : graph.persons[partner].id
  const whole: DescendantViewer = { personId, line: said, partnerId }
  const question = (steps: 1 | 2): DescendantInvitation => ({
    ...{ kind: 'descendant', personId, steps, line: null, partnerId: null },
  })
  // Nothing is left to ask of a parent, and the tree cannot say that they are one.
  const isEither = isWhole && orGrandparent
  const isAnswer = isWhole && !isEither && !isDoubtful
  return {
    ...{ kind, person: ref(person), partner: partner === NO_PERSON ? null : ref(partner), onSide },
    beside: partner === NO_PERSON ? beside.slice(0, RELATIVES_NAMED).map(ref) : [],
    children: childRows(graph, person, partner === NO_PERSON ? null : partner)
      .slice(0, RELATIVES_NAMED)
      .map(ref),
    viewer: isAnswer ? whole : null,
    asks: isAnswer || isEither ? null : question(said.length as 1 | 2),
    parentOrGrandparent: isEither ? { parent: whole, grandparent: question(2) } : null,
    said,
  }
}
