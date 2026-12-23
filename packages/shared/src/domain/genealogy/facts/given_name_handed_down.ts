import { foldText } from '../folded_text.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { givenNameGroups } from './given_name_groups.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

/** A father and a child with one name are no curiosity. */
const MIN_GENERATIONS = 3
const NO_NAME = 0

export interface GivenNameHandedDownFact {
  kind: 'given_name_handed_down'
  /** As the first of them wrote it. */
  givenName: string
  /** How many in a row, three at least. */
  generations: number
  /** The oldest. */
  first: FactPerson
  /** The youngest. */
  last: FactPerson
}

/**
 * The longest run of one given name, whole, from parent to child among the
 * ancestors. The viewer is not one of them, and a living person breaks the run.
 * Among equals the smallest id of the first, then of the last.
 */
export function givenNameHandedDown(
  graph: TreeGraph,
  viewerId: string
): GivenNameHandedDownFact | null {
  const { persons, fatherOf, motherOf } = graph
  const { nameable } = viewerAncestry(graph, viewerId)
  const nameOf = comparableNames(graph, viewerId)
  /** Length of the longest run from each ancestor down, and who it ends with. */
  const generations = new Int32Array(persons.length).fill(1)
  const lastOf = new Int32Array(persons.length)
  for (const row of nameable) lastOf[row] = row

  let first = NO_PERSON
  // Children first: the run of a person is final when their turn comes.
  for (const child of nameable) {
    if (nameOf[child] === NO_NAME) continue
    const run = generations[child]
    if (
      first === NO_PERSON ||
      run > generations[first] ||
      (run === generations[first] && persons[child].id < persons[first].id)
    ) {
      first = child
    }
    for (let slot = 0; slot < 2; slot++) {
      const parent = slot === 0 ? fatherOf[child] : motherOf[child]
      if (parent === NO_PERSON || nameOf[parent] !== nameOf[child]) continue
      const isLonger = run + 1 > generations[parent]
      const isTied = run + 1 === generations[parent]
      if (isLonger || (isTied && persons[lastOf[child]].id < persons[lastOf[parent]].id)) {
        generations[parent] = run + 1
        lastOf[parent] = lastOf[child]
      }
    }
  }

  if (first === NO_PERSON || generations[first] < MIN_GENERATIONS) return null
  return {
    kind: 'given_name_handed_down',
    givenName: persons[first].givenName.trim().replace(/\s+/g, ' '),
    generations: generations[first],
    first: factPerson(persons[first])!,
    last: factPerson(persons[lastOf[first]])!,
  }
}

/**
 * By graph position: equal numbers are equal names. `NO_NAME` for whoever breaks
 * a run: the living, those a fact may not name and those without a given name.
 */
function comparableNames(graph: TreeGraph, viewerId: string): Int32Array {
  const { names, nameOf } = givenNameGroups(graph, viewerId)
  const numbers = new Map<string, number>()
  const numberOfName = names.map((name) => {
    if (name.trim() === '') return NO_NAME
    const folded = foldText(name)
    const number = numbers.get(folded) ?? numbers.size + 1
    numbers.set(folded, number)
    return number
  })
  const comparable = new Int32Array(graph.persons.length).fill(NO_NAME)
  const { nameable } = viewerAncestry(graph, viewerId)
  for (const row of nameable) {
    comparable[row] = numberOfName[nameOf[row]]
  }
  return comparable
}
