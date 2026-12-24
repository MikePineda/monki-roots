import { NO_PERSON } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'

/**
 * Two persons who share a parent are half siblings when there are three parents
 * between them, whoever is called the father: the rule of `kinshipFrom`.
 */
export function isHalfSibling({ fatherOf, motherOf }: TreeGraph, a: number, b: number): boolean {
  const parents = new Set([fatherOf[a], motherOf[a], fatherOf[b], motherOf[b]])
  parents.delete(NO_PERSON)
  return parents.size > 2
}
