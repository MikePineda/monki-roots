import { NO_PERSON, type TreeGraph, type VisitorSide } from '@monkiroots/shared'

/** The bits of a side: somebody may be on both, as the root and a full sibling are. */
export const PATERNAL_SIDE = 1
export const MATERNAL_SIDE = 2

/**
 * On which side of the family of the root everybody is, by graph position. A person is on
 * a side when they are an ancestor of the root through that parent, the parent included,
 * or a child or a partner of one: whoever the tree has beside an ancestor as a couple, or
 * as the other parent of one of their children. An ancestor stays on the side they are an
 * ancestor on: the father of the root is beside its mother, and is not of her family. 0
 * for everybody else. One pass over the ancestors: nothing here depends on who looks at
 * the tree.
 */
export function sideMembers(graph: TreeGraph, root: number): Uint8Array {
  const { fatherOf, motherOf, childrenOf, partnersOf } = graph
  const ancestors = new Uint8Array(graph.persons.length)
  const climb = (from: number, side: number) => {
    const waiting = from === NO_PERSON ? [] : [from]
    for (let row = waiting.pop(); row !== undefined; row = waiting.pop()) {
      if ((ancestors[row] & side) !== 0) continue
      ancestors[row] |= side
      for (const parent of [fatherOf[row], motherOf[row]]) {
        if (parent !== NO_PERSON) waiting.push(parent)
      }
    }
  }
  climb(fatherOf[root], PATERNAL_SIDE)
  climb(motherOf[root], MATERNAL_SIDE)

  const sides = new Uint8Array(ancestors.length)
  for (let row = 0; row < ancestors.length; row++) {
    const side = ancestors[row]
    if (side === 0) continue
    for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
      const child = childrenOf.values[at]
      sides[child] |= side
      const other = fatherOf[child] === row ? motherOf[child] : fatherOf[child]
      if (other !== NO_PERSON) sides[other] |= side
    }
    for (let at = partnersOf.offsets[row]; at < partnersOf.offsets[row + 1]; at++) {
      sides[partnersOf.values[at]] |= side
    }
  }
  for (let row = 0; row < ancestors.length; row++) {
    if (ancestors[row] !== 0) sides[row] = ancestors[row]
  }
  return sides
}

/**
 * Whether somebody is on the side that was chosen. `both` and `unknown` choose none:
 * nobody is put first, and the whole tree is searched alike.
 */
export function isOnSide(sides: Uint8Array, row: number, side: VisitorSide): boolean {
  if (side === 'paternal') return (sides[row] & PATERNAL_SIDE) !== 0
  if (side === 'maternal') return (sides[row] & MATERNAL_SIDE) !== 0
  return false
}
