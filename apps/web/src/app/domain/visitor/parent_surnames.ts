import { NO_PERSON } from '@monkiroots/shared'
import type { ParentSurnames } from './name_closeness'
import type { VisitorFamily } from './visitor_family'

/**
 * The first surname of each parent of somebody, for a typed surname that the record of
 * the child lacks (`nameCloseness`): `null` for a parent the tree does not have, or has
 * without a surname. Of a surname field that nobody could split, its first word.
 */
export function parentSurnames(family: VisitorFamily, row: number): ParentSurnames {
  const { fatherOf, motherOf } = family.tree.graph
  const first = (parent: number) => {
    const names = parent === NO_PERSON ? null : family.namesOf(parent)
    if (names === null || names.first.length === 0) return null
    return names.isWhole ? names.first.slice(0, 1) : names.first
  }
  return { father: first(fatherOf[row]), mother: first(motherOf[row]) }
}
