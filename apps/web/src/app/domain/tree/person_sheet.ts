import {
  exampleAncestorPaths,
  NO_PERSON,
  personIndex,
  type ParentLineage,
  type TreeGraph,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import type { FamilyRecords, FamilyTie } from './family_records'
import { isHalfSibling } from './half_sibling'
import { coParentRows, kinshipView, type KinshipView } from './kinship_view'
import { lifeEventView, type LifeEventView } from './life_event_view'
import { linePersonView, type LinePersonView } from './line_person_view'
import { pathGrandparent, type PathGrandparent } from './path_grandparent'
import { personBrief, type PersonBrief } from './person_brief'
import type { ViewerPerspective } from './viewer_perspective'

/** Paths written out in full; `pathCount` says how many there are. */
export const EXAMPLE_PATHS = 5

export interface RelativeView extends PersonBrief {
  lineage: ParentLineage
  /** False for a second set of parents, which ancestry does not follow. */
  preferred: boolean
}

export interface PartnerView extends PersonBrief {
  marriage: LifeEventView | null
}

export interface SiblingView extends PersonBrief {
  /** Only when the tree proves it. */
  half: boolean
}

/** Everything the app says about one person, seen by the viewer. */
export interface PersonSheet extends Omit<PersonBrief, 'birth' | 'death'> {
  givenName: string
  surname: string
  /** Attached sources; `null` when the export did not say. */
  sourceCount: number | null
  birth: LifeEventView | null
  death: LifeEventView | null
  parents: RelativeView[]
  /** Whoever has a child with them, whether or not the tree calls them a couple. */
  coParents: PersonBrief[]
  /** From couple records, also without children. */
  partners: PartnerView[]
  /** Eldest first, then whom nothing dates in the order of the source, like `siblings`. */
  children: RelativeView[]
  siblings: SiblingView[]
  kinship: KinshipView
  /** Lines of descent from this ancestor to the viewer; 0 for anybody else, 1 for the viewer. */
  pathCount: bigint
  /** Some of them, shortest first, from the viewer up. */
  examplePaths: LinePersonView[][]
  /** The grandparent each example path climbs through; `null` for one that ends at a parent. */
  pathGrandparents: (PathGrandparent | null)[]
}

export function personSheet(
  tree: AnnotatedTree,
  family: FamilyRecords,
  viewer: ViewerPerspective,
  personId: string
): PersonSheet {
  const { graph } = tree
  const row = personIndex(graph, personId)
  const person = graph.persons[row]
  const pathCount = viewer.pathsTo(personId)
  const paths =
    pathCount === 0n
      ? []
      : exampleAncestorPaths(graph, viewer.viewerId, personId, EXAMPLE_PATHS).map((path) =>
          path.map((id) => personIndex(graph, id))
        )
  const relative = ({ row: at, lineage, preferred }: FamilyTie): RelativeView => ({
    ...personBrief(tree, at),
    lineage,
    preferred,
  })

  return {
    ...personBrief(tree, row),
    givenName: person.givenName,
    surname: person.surname,
    sourceCount: person.sourceCount,
    birth: lifeEventView(graph, person.birth),
    death: lifeEventView(graph, person.death),
    parents: family.parentsOf(personId).map(relative),
    coParents: coParentRows(graph, row).map((at) => personBrief(tree, at)),
    partners: family.partnersOf(personId).map(({ row: at, couple }) => ({
      ...personBrief(tree, at),
      marriage: lifeEventView(graph, couple.marriage),
    })),
    children: family.childrenOf(personId).map(relative).sort(eldestFirst),
    siblings: siblingRows(graph, row)
      .map((at) => ({ ...personBrief(tree, at), half: isHalfSibling(graph, row, at) }))
      .sort(eldestFirst),
    kinship: kinshipView(graph, viewer, row),
    pathCount,
    examplePaths: paths.map((path) =>
      path.map((at, generation) => linePersonView(tree, at, generation))
    ),
    pathGrandparents: paths.map((path) => pathGrandparent(graph, path)),
  }
}

/** Everybody who shares a preferred parent. */
function siblingRows(graph: TreeGraph, row: number): number[] {
  const { offsets, values } = graph.childrenOf
  const rows = new Set<number>()
  for (const parent of [graph.fatherOf[row], graph.motherOf[row]]) {
    if (parent === NO_PERSON) continue
    for (const child of values.subarray(offsets[parent], offsets[parent + 1])) rows.add(child)
  }
  rows.delete(row)
  return [...rows]
}

/**
 * By year, then by id. Whoever has no year, as the living never do, comes last
 * and keeps the order of the source: any other one would say something.
 */
function eldestFirst(a: PersonBrief, b: PersonBrief): number {
  if (a.year === null || b.year === null) return Number(a.year === null) - Number(b.year === null)
  return a.year.year - b.year.year || (a.id < b.id ? -1 : 1)
}
