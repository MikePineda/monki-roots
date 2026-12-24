import type { DatePoint } from '../gedcomx_date.ts'
import { YOUNGEST_PARENT_AGE } from '../lifespan.ts'
import { NO_PERSON } from '../tree_graph.ts'
import { exactBirths } from './exact_births.ts'
import { yearsOfAge } from './exact_date.ts'
import { isNameable } from './fact_person.ts'
import { rememberLastViewer } from './last_viewer_memo.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

/** Of an older parent one of the dates is most likely wrong. */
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
  const birthOf = exactBirths(graph)

  const addPair = (parent: number, child: number, birth: DatePoint) => {
    if (parent === NO_PERSON || isNameableAncestor[parent] === 0) return
    const parentBirth = birthOf(parent)
    if (parentBirth === null) return
    const age = yearsOfAge(parentBirth, birth)
    if (age < YOUNGEST_PARENT_AGE || age > OLDEST_AGE) return
    parents[count] = parent
    children[count] = child
    ages[count] = age
    years[count++] = birth.year
  }
  for (const [child, father] of fatherOf.entries()) {
    const mother = motherOf[child]
    if (father === NO_PERSON && mother === NO_PERSON) continue
    const birth = birthOf(child)
    if (birth === null || !isNameable(persons[child])) continue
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
