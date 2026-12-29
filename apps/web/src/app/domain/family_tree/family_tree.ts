import { isRecorded, NO_PERSON, paternalSurname, type TreeGraph } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { eldestFirst } from '../tree/eldest_first'
import { coParentRows } from '../tree/kinship_view'
import { relatedPerson, type RelatedPerson } from '../tree/related_person'
import type { ViewerPerspective } from '../tree/viewer_perspective'
import type { AncestorHomes, ParentStep } from './ancestor_homes'
import { placeOfSteps, stepsOf, type PlaceNumber } from './tree_opening'

export const LEAST_TREE_GENERATIONS = 3
/**
 * Drawn before anybody moves over the tree. At most 8,191 persons, however complete it is:
 * the count doubles each time. The rest opens as one moves (`tree_growth.ts`).
 */
export const MOST_TREE_GENERATIONS = 12
/** What one more step along a line brings. */
export const GENERATIONS_PER_STEP = 10

/** Nobody: the place has no person. */
export const NO_ONE = -1

export interface FamilyTreePerson extends RelatedPerson {
  givenName: string
  /** The first one, which they pass on; `null` when nobody wrote any. */
  surname: string | null
  /** Generations known above them, by the longest line. */
  above: number
  children: number
  /** Parents of another record, which ancestry does not follow. */
  otherParents: number
  /**
   * The steps along the longest line above them, 0 to a father and 1 to a mother, to the last
   * one whose parents one more step along the line shows. Empty at the end of a line, and
   * where it goes on at a place of its own.
   */
  climb: string
}

/**
 * What stands in a place above the focus:
 * - `person`: somebody known, in the one place where they are drawn in full (`AncestorHomes`).
 * - `reference`: somebody known whose place is another one. Nobody stands above it.
 * - `unknown`: the parent whom nobody recorded, beside the one who is known.
 * - `outside`: the other parent of somebody the tree does not have, "you" or a relative in
 *   between. Nobody left it out: nothing is drawn there and nothing is said of it.
 * - `end`: nobody recorded either parent.
 * - `more`: the parents are known and not drawn.
 */
export type FamilyTreePlaceKind = 'person' | 'reference' | 'unknown' | 'outside' | 'end' | 'more'

export interface FamilyTreePlace {
  kind: FamilyTreePlaceKind
  /** Of the place; of the child for an `end` and for a `more`. */
  number: PlaceNumber
  /** 0 for the focus. */
  generation: number
  /** `null` for the focus, and for what stands for both parents. */
  side: 'father' | 'mother' | null
  /** Where the child is in `slots`; `NO_ONE` for the focus. */
  child: number
  /** Where they are in `persons`, or `NO_ONE`. */
  person: number
  /** Of a `reference`: the place where they are drawn in full. */
  home: PlaceNumber | null
}

/** A parent, with the place where they are drawn in full when it is not this one. */
export interface GrownParent {
  kind: 'person' | 'reference' | 'unknown' | 'outside'
  number: PlaceNumber
  /** Where they are in `persons`, or `NO_ONE`. */
  person: number
  home: PlaceNumber | null
}

/** What goes on top of a drawing that is already there. */
export interface FamilyTreeBranches {
  /** Both parents of each child, the father first. A child comes before its own parents. */
  families: { child: PlaceNumber; parents: GrownParent[] }[]
  persons: FamilyTreePerson[]
}

export interface FamilyTreeBranchesAsks {
  focusId: string
  /** The places whose parents are asked for, with those above them. */
  from: readonly PlaceNumber[]
  /** Above each of those. */
  generations: number
  /** Everybody on the way to this place too, with the other parent of each; `null` for none. */
  to: PlaceNumber | null
}

export interface FamilyTree {
  /** The focus first, then generation by generation, a father before a mother. */
  slots: FamilyTreePlace[]
  /** Of the focus: whoever has a child with them, then whom the tree calls their partner. */
  partners: { person: number; hadChildren: boolean }[]
  /** Of the focus, those of each partner together. `partner` is `NO_ONE` when it is unknown. */
  children: { person: number; partner: number }[]
  /** Each one once, however many places they fill. */
  persons: FamilyTreePerson[]
}

export interface FamilyTreeAsks {
  focusId: string
  /** Drawn above the focus. */
  generations: number
  /** Places whose parents are drawn as well, and those of everybody on the way to them. */
  open: readonly PlaceNumber[]
}

/** Works on what is drawn alone: the depth and the size of the tree cost next to nothing. */
export function familyTree(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  above: Int32Array,
  homes: AncestorHomes,
  { generations, open }: Omit<FamilyTreeAsks, 'focusId'>
): FamilyTree {
  const { graph } = tree
  const { focus } = homes
  const people = new People(tree, viewer, above, homes)
  const opened = open.map(stepsOf)
  const isOpen = (steps: string) => opened.some((one) => one.startsWith(steps))

  const places: FamilyTreePlace[] = []
  const steps = ['']
  const rows = [focus]
  places.push({
    ...{ kind: 'person', number: placeOfSteps(''), generation: 0, side: null, child: NO_ONE },
    ...{ person: people.ancestor(focus), home: null },
  })
  // The list grows while it is read: a line of any length needs no recursion.
  for (let at = 0; at < places.length; at++) {
    const { kind, generation, number } = places[at]
    if (kind !== 'person') continue
    const isEnd = above[rows[at]] === 0
    if (isEnd || (generation >= generations && !isOpen(steps[at]))) {
      places.push({
        ...{ kind: isEnd ? 'end' : 'more', number, generation: generation + 1, side: null },
        ...{ child: at, person: NO_ONE, home: null },
      })
      rows.push(NO_PERSON)
      steps.push('')
      continue
    }
    for (const step of STEPS) {
      const parent = parentAt(graph, homes, people, { row: rows[at], steps: steps[at] }, step)
      const side = step === 0 ? 'father' : 'mother'
      places.push({ ...parent.place, generation: generation + 1, side, child: at })
      rows.push(parent.row)
      steps.push(parent.steps)
    }
  }

  return { slots: places, ...familyBelow(graph, focus, people), persons: people.list }
}

/** The next generations above some places, or the way to one. It costs what it answers. */
export function familyTreeBranches(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  above: Int32Array,
  homes: AncestorHomes,
  { from, generations, to }: Omit<FamilyTreeBranchesAsks, 'focusId'>
): FamilyTreeBranches {
  const people = new People(tree, viewer, above, homes)
  const families = new Map<string, FamilyTreeBranches['families'][number]>()
  const open = (child: Standing): Standing[] => {
    const parents = STEPS.map((step) => parentAt(tree.graph, homes, people, child, step))
    const places = parents.map(({ place }) => place)
    families.set(child.steps, { child: placeOfSteps(child.steps), parents: places })
    return parents.filter(({ place }) => place.kind === 'person')
  }
  for (const place of from) {
    const steps = stepsOf(place)
    const row = homes.rowAt(steps)
    let edge: Standing[] = row === null ? [] : [{ row, steps }]
    for (let up = 0; up < generations; up++) {
      edge = edge.filter(({ row }) => above[row] > 0).flatMap(open)
    }
  }
  const way = to === null ? '' : stepsOf(to)
  let next: Standing | undefined = { row: homes.focus, steps: '' }
  for (let at = 1; at <= way.length && next !== undefined && above[next.row] > 0; at++) {
    const steps = way.slice(0, at)
    next = open(next).find((parent) => parent.steps === steps)
  }
  return { families: [...families.values()], persons: people.list }
}

const STEPS: readonly ParentStep[] = [0, 1]

/** Somebody drawn in full, and the way to them. */
interface Standing {
  row: number
  steps: string
}

/** One parent of somebody: there in full too, a reference to where they are, or a gap. */
function parentAt(
  graph: TreeGraph,
  homes: AncestorHomes,
  people: People,
  child: Standing,
  step: ParentStep
): Standing & { place: GrownParent } {
  const row = (step === 0 ? graph.fatherOf : graph.motherOf)[child.row]
  const steps = `${child.steps}${step}`
  const number = placeOfSteps(steps)
  if (row === NO_PERSON) {
    // A gap is something the tree does not know of one of its records.
    const kind = isRecorded(graph, child.row) ? 'unknown' : 'outside'
    return { row, steps, place: { kind, number, person: NO_ONE, home: null } }
  }
  const person = people.ancestor(row)
  if (homes.isHome(child.row, step)) {
    return { row, steps, place: { kind: 'person', number, person, home: null } }
  }
  const home = placeOfSteps(homes.stepsTo(row)!)
  return { row, steps, place: { kind: 'reference', number, person, home } }
}

/**
 * The steps along the longest line above an ancestor, so that the parents of the last one are
 * as many generations up as one step brings. It stops where the line goes on at another place.
 */
function longestLine(
  { fatherOf, motherOf }: TreeGraph,
  above: Int32Array,
  homes: AncestorHomes,
  from: number
): string {
  let [steps, row] = ['', from]
  while (steps.length < GENERATIONS_PER_STEP - 1 && above[row] > 0) {
    const father = fatherOf[row]
    const step = father !== NO_PERSON && above[father] === above[row] - 1 ? 0 : 1
    const next = step === 0 ? father : motherOf[row]
    if (above[next] === 0 || !homes.isHome(row, step)) break
    steps += step
    row = next
  }
  return steps
}

function familyBelow(
  graph: TreeGraph,
  focus: number,
  people: People
): Pick<FamilyTree, 'partners' | 'children'> {
  const { fatherOf, motherOf, partnersOf } = graph
  const coParents = coParentRows(graph, focus)
  const recorded = partnersOf.values.subarray(
    partnersOf.offsets[focus],
    partnersOf.offsets[focus + 1]
  )
  const partners = [...new Set([...coParents, ...recorded])].filter((row) => row !== focus)
  const otherParent = (child: number) =>
    fatherOf[child] === focus ? motherOf[child] : fatherOf[child]
  return {
    partners: partners.map((row) => ({
      person: people.at(row),
      hadChildren: coParents.includes(row),
    })),
    children: childRows(graph, focus)
      .map((row) => ({ person: people.at(row), partner: partners.indexOf(otherParent(row)) }))
      .sort(
        (a, b) => a.partner - b.partner || eldestFirst(people.list[a.person], people.list[b.person])
      ),
  }
}

function childRows({ childrenOf }: TreeGraph, row: number): number[] {
  return [...childrenOf.values.subarray(childrenOf.offsets[row], childrenOf.offsets[row + 1])]
}

/** The persons of the drawing, each one described once. */
class People {
  readonly list: FamilyTreePerson[] = []
  readonly #places = new Map<number, number>()

  constructor(
    private readonly tree: AnnotatedTree,
    private readonly viewer: ViewerPerspective,
    private readonly above: Int32Array,
    private readonly homes: AncestorHomes
  ) {}

  /** Somebody above the focus, or the focus. */
  ancestor(row: number): number {
    const { graph } = this.tree
    return this.at(row, () => longestLine(graph, this.above, this.homes, row))
  }

  at(row: number, climb = () => ''): number {
    const known = this.#places.get(row)
    if (known !== undefined) return known
    const { graph } = this.tree
    const { id, givenName } = graph.persons[row]
    const others = (graph.alternateParentLinks.get(id) ?? [])
      .map(({ parentId }) => graph.indexById.get(parentId))
      .filter(
        (parent) =>
          parent !== undefined && parent !== graph.fatherOf[row] && parent !== graph.motherOf[row]
      )
    const place = this.list.push({
      ...relatedPerson(this.tree, this.viewer, row),
      surname: paternalSurname(graph, id)?.surname ?? null,
      ...{ givenName, above: this.above[row], children: childRows(graph, row).length },
      ...{ otherParents: new Set(others).size, climb: climb() },
    })
    this.#places.set(row, place - 1)
    return place - 1
  }
}
