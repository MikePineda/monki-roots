import { ancestorsInOrder } from '../ancestor_order.ts'
import { compareText } from '../ranked_counts.ts'
import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { firstInOrder } from './first_in_order.ts'

export interface LargestFamilyFact {
  kind: 'largest_family'
  /** `null` when that parent is not recorded or has no name. One of them has. */
  father: FactPerson | null
  mother: FactPerson | null
  /** Deceased ones, two at least. */
  children: number
}

interface Family {
  father: number
  mother: number
  children: number
}

/**
 * The parents of an ancestor, or of the viewer, with the most recorded children
 * of the two together; a child with one known parent belongs to that parent
 * alone. Neither living children nor living parents count. Among equals the
 * smallest id of the father, then of the mother; a missing one goes first.
 */
export function largestFamily(graph: TreeGraph, viewerId: string): LargestFamilyFact | null {
  const { persons, fatherOf, motherOf } = graph
  const keyOf = (child: number) =>
    (fatherOf[child] + 1) * (persons.length + 1) + (motherOf[child] + 1)

  const families = new Map<number, Family>()
  for (const child of ancestorsInOrder(graph, personIndex(graph, viewerId))) {
    const father = fatherOf[child]
    const mother = motherOf[child]
    if (father === NO_PERSON && mother === NO_PERSON) continue
    if (persons[father]?.living || persons[mother]?.living) continue
    families.set(keyOf(child), { father, mother, children: 0 })
  }
  for (const [child, person] of persons.entries()) {
    if (person.living) continue
    const family = families.get(keyOf(child))
    if (family !== undefined) family.children++
  }

  const named = (row: number) => (row === NO_PERSON ? null : factPerson(persons[row]))
  const idOf = (row: number) => (row === NO_PERSON ? '' : persons[row].id)
  const largest = firstInOrder(
    [...families.values()].filter(
      ({ father, mother }) => named(father) !== null || named(mother) !== null
    ),
    (a, b) =>
      b.children - a.children ||
      compareText(idOf(a.father), idOf(b.father)) ||
      compareText(idOf(a.mother), idOf(b.mother))
  )
  if (largest === null || largest.children < 2) return null
  return {
    kind: 'largest_family',
    father: named(largest.father),
    mother: named(largest.mother),
    children: largest.children,
  }
}
