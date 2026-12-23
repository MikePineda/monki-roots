import { foldText } from '../folded_text.ts'
import { compareText } from '../ranked_counts.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { firstInOrder } from './first_in_order.ts'

/** A father and a child with one name are no curiosity. */
const MIN_GENERATIONS = 3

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
  const ancestors = [...deceasedAncestors(graph, viewerId)].filter(
    (row) => factPerson(persons[row]) !== null && persons[row].givenName.trim() !== ''
  )
  const names = new Map(ancestors.map((row) => [row, foldText(persons[row].givenName)]))
  /** Length of the longest run from each ancestor down, and who it ends with. */
  const runs = new Map(ancestors.map((row) => [row, { generations: 1, last: row }]))
  // Children first: the run of a person is final when their turn comes.
  for (const child of ancestors) {
    const { generations, last } = runs.get(child)!
    for (const parent of [fatherOf[child], motherOf[child]]) {
      if (parent === NO_PERSON || names.get(parent) !== names.get(child)) continue
      const known = runs.get(parent)!
      const isLonger = generations + 1 > known.generations
      const isTied = generations + 1 === known.generations
      if (isLonger || (isTied && persons[last].id < persons[known.last].id)) {
        runs.set(parent, { generations: generations + 1, last })
      }
    }
  }

  const longest = firstInOrder(
    runs,
    ([a, first], [b, second]) =>
      second.generations - first.generations || compareText(persons[a].id, persons[b].id)
  )
  if (longest === null || longest[1].generations < MIN_GENERATIONS) return null
  const [row, { generations, last }] = longest
  return {
    kind: 'given_name_handed_down',
    givenName: persons[row].givenName.trim().replace(/\s+/g, ' '),
    generations,
    first: factPerson(persons[row])!,
    last: factPerson(persons[last])!,
  }
}
