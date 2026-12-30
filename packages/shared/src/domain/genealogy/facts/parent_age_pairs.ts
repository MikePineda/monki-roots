import type { DatePoint } from '../gedcomx_date.ts'
import { NO_PERSON } from '../tree_graph.ts'
import { exactBirths } from './exact_births.ts'
import { yearsOfAge } from './exact_date.ts'
import { isNameable } from './fact_person.ts'
import { rememberLastViewer } from './last_viewer_memo.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

/** Outside of these a date is most likely wrong. */
const YOUNGEST_AGE = 14
const OLDEST_AGE = 80

/** The pairs of `parentAges` as columns, one entry per pair: a large tree has too many for objects. */
export interface ParentAgePairs {
  /** Graph positions. */
  readonly parents: Int32Array
  readonly children: Int32Array
  /** In whole years. */
  readonly ages: Uint8Array
  /** Of the child's birth. */
  readonly years: Int16Array
}

/**
 * Every child of an ancestor, brothers and sisters of ancestors included, when
 * both births are exact. The age would tell the birth of a living child, so the
 * children are deceased as well.
 */
export const parentAgePairs = rememberLastViewer((graph, viewerId): ParentAgePairs => {
  const { persons, fatherOf, motherOf } = graph
  const mostPairs = graph.childrenOf.values.length
  const parents = new Int32Array(mostPairs)
  const children = new Int32Array(mostPairs)
  const ages = new Uint8Array(mostPairs)
  const years = new Int16Array(mostPairs)
  let count = 0

  const isNameableAncestor = new Uint8Array(persons.length)
  for (const row of viewerAncestry(graph, viewerId).nameable) isNameableAncestor[row] = 1
  const isAsked = (parent: number) => parent !== NO_PERSON && isNameableAncestor[parent] === 1
  const birthOf = exactBirths(graph)

  const addPair = (parent: number, child: number, birth: DatePoint) => {
    if (!isAsked(parent)) return
    const parentBirth = birthOf(parent)
    if (parentBirth === null) return
    const age = yearsOfAge(parentBirth, birth)
    if (age < YOUNGEST_AGE || age > OLDEST_AGE) return
    parents[count] = parent
    children[count] = child
    ages[count] = age
    years[count++] = birth.year
  }
  for (const [child, father] of fatherOf.entries()) {
    const mother = motherOf[child]
    // Before the date is read, which is the slow part.
    if (!isAsked(father) && !isAsked(mother)) continue
    // Most children are ancestors too, whose names were looked at already.
    if (isNameableAncestor[child] === 0 && !isNameable(persons[child])) continue
    const birth = birthOf(child)
    if (birth === null) continue
    addPair(father, child, birth)
    addPair(mother, child, birth)
  }

  return {
    parents: parents.subarray(0, count),
    children: children.subarray(0, count),
    ages: ages.subarray(0, count),
    years: years.subarray(0, count),
  }
})
