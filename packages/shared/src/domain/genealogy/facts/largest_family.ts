import { compareText } from '../ranked_counts.ts'
import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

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
  const { persons, fatherOf, motherOf, childrenOf } = graph
  const { offsets, values } = childrenOf
  const { everybody } = viewerAncestry(graph, viewerId)
  const isOfTheLine = new Uint8Array(persons.length)
  for (const row of everybody) isOfTheLine[row] = 1

  /*
   * A family is counted when the turn of its father comes, or of its mother when
   * no father is known. These two hold the families of that one parent, by the
   * position of the mother plus two; 1 is a father alone and 0 a mother alone.
   */
  const children = new Int32Array(persons.length + 2)
  const hasSomebodyOfTheLine = new Uint8Array(persons.length + 2)
  const familyOf = (child: number, parent: number) => {
    if (fatherOf[child] === parent) return motherOf[child] + 2
    return fatherOf[child] === NO_PERSON ? 0 : -1
  }

  let largest: Family | null = null
  for (const parent of everybody) {
    // Not even with all their children in one family.
    if (offsets[parent + 1] - offsets[parent] < (largest?.children ?? 2)) continue
    for (let at = offsets[parent]; at < offsets[parent + 1]; at++) {
      const family = familyOf(values[at], parent)
      if (family === -1) continue
      if (!persons[values[at]].living) children[family]++
      if (isOfTheLine[values[at]] === 1) hasSomebodyOfTheLine[family] = 1
    }
    for (let at = offsets[parent]; at < offsets[parent + 1]; at++) {
      const family = familyOf(values[at], parent)
      if (family === -1) continue
      const count = hasSomebodyOfTheLine[family] === 1 ? children[family] : 0
      // Left clean for the next parent; the other children of the family find nothing.
      children[family] = hasSomebodyOfTheLine[family] = 0
      if (count < 2 || (largest !== null && count < largest.children)) continue
      const candidate = {
        father: family === 0 ? NO_PERSON : parent,
        mother: family === 0 ? parent : family - 2,
        children: count,
      }
      if (canBeTold(graph, candidate) && goesBefore(graph, candidate, largest)) largest = candidate
    }
  }
  if (largest === null) return null
  return {
    kind: 'largest_family',
    father: named(graph, largest.father),
    mother: named(graph, largest.mother),
    children: largest.children,
  }
}

function named({ persons }: TreeGraph, row: number): FactPerson | null {
  return row === NO_PERSON ? null : factPerson(persons[row])
}

function canBeTold(graph: TreeGraph, { father, mother }: Family): boolean {
  if (graph.persons[father]?.living || graph.persons[mother]?.living) return false
  return named(graph, father) !== null || named(graph, mother) !== null
}

function goesBefore({ persons }: TreeGraph, a: Family, b: Family | null): boolean {
  if (b === null || a.children !== b.children) return b === null || a.children > b.children
  const idOf = (row: number) => (row === NO_PERSON ? '' : persons[row].id)
  const order =
    compareText(idOf(a.father), idOf(b.father)) || compareText(idOf(a.mother), idOf(b.mother))
  return order < 0
}
