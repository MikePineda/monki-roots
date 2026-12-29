import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'

/**
 * Whoever the tree has beside a person, by graph position: with a child of both first,
 * then as a couple, each of them once. The rule of `partnersBeside`, read from the graph
 * for many persons at once.
 */
export function rowsBeside(graph: TreeGraph, row: number): number[] {
  const { fatherOf, motherOf, childrenOf, partnersOf } = graph
  const beside: number[] = []
  const add = (other: number) => {
    if (other !== NO_PERSON && other !== row && !beside.includes(other)) beside.push(other)
  }
  for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
    const child = childrenOf.values[at]
    add(fatherOf[child] === row ? motherOf[child] : fatherOf[child])
  }
  for (let at = partnersOf.offsets[row]; at < partnersOf.offsets[row + 1]; at++) {
    add(partnersOf.values[at])
  }
  return beside
}

/** The children of a person, or those they had with somebody. */
export function childRows(graph: TreeGraph, row: number, withRow: number | null = null): number[] {
  const { fatherOf, motherOf, childrenOf } = graph
  const children: number[] = []
  for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
    const child = childrenOf.values[at]
    if (withRow === null || fatherOf[child] === withRow || motherOf[child] === withRow) {
      children.push(child)
    }
  }
  return children
}
