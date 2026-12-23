import type { DatePoint } from '../gedcomx_date.ts'
import { compareText } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { deceasedAncestors } from './deceased_ancestors.ts'
import { exactDate, yearsOfAge } from './exact_date.ts'
import { factPerson } from './fact_person.ts'
import type { FactPerson } from './fact_person.ts'
import { hasSources } from './has_sources.ts'

/** Outside of these a date is most likely wrong. */
const YOUNGEST_AGE = 14
const OLDEST_AGE = 80

/** An ancestor on the day one of their children was born. */
export interface ParentAge {
  parent: FactPerson
  child: FactPerson
  /** In whole years. One too many at most, when a date has no month or no day. */
  age: number
  /** Of the child's birth. */
  year: number
  /** Whether both of them have a source. */
  documented: boolean
}

/** The last answer for each graph, which never changes: three facts ask the same. */
const lastAnswers = new WeakMap<TreeGraph, { viewerId: string; ages: readonly ParentAge[] }>()

/**
 * Every child of an ancestor, brothers and sisters of ancestors included, when
 * both births are exact. The age would tell the birth of a living child, so the
 * children are deceased as well.
 */
export function parentAges(graph: TreeGraph, viewerId: string): readonly ParentAge[] {
  const last = lastAnswers.get(graph)
  if (last?.viewerId === viewerId) return last.ages
  const ages = readParentAges(graph, viewerId)
  lastAnswers.set(graph, { viewerId, ages })
  return ages
}

function readParentAges(graph: TreeGraph, viewerId: string): ParentAge[] {
  const { persons, childrenOf } = graph
  const ages: ParentAge[] = []
  // Most persons are asked for three times: as a parent, and by both of their own.
  const births = new Map<number, DatePoint | null>()
  const birthOf = (row: number) => {
    let birth = births.get(row)
    if (birth === undefined) births.set(row, (birth = exactDate(persons[row].birth)))
    return birth
  }
  for (const row of deceasedAncestors(graph, viewerId)) {
    const parent = factPerson(persons[row])
    const parentBirth = birthOf(row)
    if (parent === null || parentBirth === null) continue
    const isParentDocumented = hasSources(persons[row])
    for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
      const child = factPerson(persons[childrenOf.values[at]])
      const birth = birthOf(childrenOf.values[at])
      if (child === null || birth === null) continue
      const age = yearsOfAge(parentBirth, birth)
      if (age >= YOUNGEST_AGE && age <= OLDEST_AGE) {
        const documented = isParentDocumented && hasSources(persons[childrenOf.values[at]])
        ages.push({ parent, child, age, year: birth.year, documented })
      }
    }
  }
  return ages
}

/**
 * Puts documented pairs first: a record is a wrong date more often than not, so
 * the others only count when there is no documented one.
 */
export function compareDocumented(a: ParentAge, b: ParentAge): number {
  return Number(b.documented) - Number(a.documented)
}

/** Settles a tie: the smallest id of the parent, then of the child. */
export function compareParentAndChild(a: ParentAge, b: ParentAge): number {
  return compareText(a.parent.id, b.parent.id) || compareText(a.child.id, b.child.id)
}
