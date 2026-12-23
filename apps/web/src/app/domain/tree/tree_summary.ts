import { personIndex, treeStats, type TreeSnapshot, type TreeStats } from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { personRef, type PersonRef } from './person_ref'

/** What the snapshot says about itself. */
export type SnapshotFacts = Pick<TreeSnapshot, 'v' | 'treeName' | 'rootPersonId' | 'generatedAt'>

/** The cover of the tree. */
export interface TreeSummary {
  treeName: string
  personCount: number
  rootPersonId: string
  /** ISO 8601. */
  generatedAt: string
  /** Version of the wire format, not of the tree. */
  snapshotVersion: number
  viewer: PersonRef
  stats: TreeStats
  /** The person behind `stats.earliest`. */
  earliest: PersonRef | null
}

export function treeSummary(
  { graph }: AnnotatedTree,
  { v, treeName, rootPersonId, generatedAt }: SnapshotFacts,
  viewerId: string
): TreeSummary {
  const refOf = (id: string) => personRef(graph.persons[personIndex(graph, id)])
  const stats = treeStats(graph, viewerId)
  return {
    treeName,
    personCount: graph.persons.length,
    rootPersonId,
    generatedAt,
    snapshotVersion: v,
    viewer: refOf(viewerId),
    stats,
    earliest: stats.earliest === null ? null : refOf(stats.earliest.personId),
  }
}
