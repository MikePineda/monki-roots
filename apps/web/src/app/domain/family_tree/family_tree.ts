import { NO_PERSON, paternalSurname, personIndex, type TreeGraph } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { eldestFirst } from '../tree/eldest_first'
import { coParentRows } from '../tree/kinship_view'
import { relatedPerson, type RelatedPerson } from '../tree/related_person'
import type { ViewerPerspective } from '../tree/viewer_perspective'
import { placeOfSteps, stepsOf, type PlaceNumber } from './tree_opening'

export const LEAST_TREE_GENERATIONS = 3
/** At most 8,191 persons, however complete the tree is. The count doubles each time. */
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
}

/**
 * What stands in a place above the focus:
 * - `person`: somebody known.
 * - `unknown`: the parent whom nobody recorded, beside the one who is known.
 * - `end`: nobody recorded either parent.
 * - `more`: the parents are known and not drawn.
 */
export type FamilyTreePlaceKind = 'person' | 'unknown' | 'end' | 'more'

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
  /** Of a `more`: the place to open for one more step along the longest line above it. */
  leads: PlaceNumber | null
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

/** Works on what is drawn alone: the depth and the size of the tree cost nothing. */
export function familyTree(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  above: Int32Array,
  { focusId, generations, open }: FamilyTreeAsks
): FamilyTree {
  const { graph } = tree
  const focus = personIndex(graph, focusId)
  const people = new People(tree, viewer, above)
  const opened = open.map(stepsOf)
  const isOpen = (steps: string) => opened.some((one) => one.startsWith(steps))

  const places: FamilyTreePlace[] = []
  const steps = ['']
  const rows = [focus]
  places.push({
    ...{ kind: 'person', number: placeOfSteps(''), generation: 0, side: null, child: NO_ONE },
    ...{ person: people.at(focus), leads: null },
  })
  // The list grows while it is read: a line of any length needs no recursion.
  for (let at = 0; at < places.length; at++) {
    const { kind, generation, number } = places[at]
    if (kind !== 'person') continue
    const parents = [graph.fatherOf[rows[at]], graph.motherOf[rows[at]]]
    const isEnd = parents.every((row) => row === NO_PERSON)
    if (isEnd || (generation >= generations && !isOpen(steps[at]))) {
      places.push({
        ...{ kind: isEnd ? 'end' : 'more', number, generation: generation + 1, side: null },
        ...{ child: at, person: NO_ONE },
        leads: isEnd ? null : placeOfSteps(steps[at] + longestLine(graph, above, rows[at])),
      })
      rows.push(NO_PERSON)
      steps.push('')
      continue
    }
    for (const [step, side] of (['father', 'mother'] as const).entries()) {
      const row = parents[step]
      const path = `${steps[at]}${step}`
      places.push({
        kind: row === NO_PERSON ? 'unknown' : 'person',
        ...{ number: placeOfSteps(path), generation: generation + 1, side, child: at },
        ...{ person: row === NO_PERSON ? NO_ONE : people.at(row), leads: null },
      })
      rows.push(row)
      steps.push(path)
    }
  }

  return { slots: places, ...familyBelow(graph, focus, people), persons: people.list }
}

/**
 * The steps along the longest line above somebody whose parents are known, so that those of
 * the last one are as many generations up as one step brings.
 */
function longestLine({ fatherOf, motherOf }: TreeGraph, above: Int32Array, from: number): string {
  let [steps, row] = ['', from]
  while (steps.length < GENERATIONS_PER_STEP - 1) {
    const [father, mother] = [fatherOf[row], motherOf[row]]
    const isByFather = father !== NO_PERSON && above[father] === above[row] - 1
    row = isByFather ? father : mother
    if (above[row] === 0) break
    steps += isByFather ? '0' : '1'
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
    private readonly above: Int32Array
  ) {}

  at(row: number): number {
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
      otherParents: new Set(others).size,
    })
    this.#places.set(row, place - 1)
    return place - 1
  }
}
