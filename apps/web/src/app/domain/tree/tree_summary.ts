import {
  personIndex,
  treeStats,
  type EstimatedYear,
  type TreeSnapshot,
  type TreeStats,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { personRef, type PersonRef } from './person_ref'
import { recordedYearOf } from './person_year'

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
  /** The year of `stats.earliest`; an estimate when its date was written as "about". */
  earliestYear: EstimatedYear | null
}

export function treeSummary(
  { graph, legendCutoffYear }: AnnotatedTree,
  { v, treeName, rootPersonId, generatedAt }: SnapshotFacts,
  viewerId: string
): TreeSummary {
  const personOf = (id: string) => graph.persons[personIndex(graph, id)]
  const stats = treeStats(graph, viewerId, legendCutoffYear)
  const earliest = stats.earliest === null ? null : personOf(stats.earliest.personId)
  return {
    treeName,
    personCount: graph.recordedPersons,
    rootPersonId,
    generatedAt,
    snapshotVersion: v,
    viewer: personRef(personOf(viewerId)),
    stats,
    earliest: earliest && personRef(earliest),
    earliestYear: earliest && recordedYearOf(graph, earliest),
  }
}
