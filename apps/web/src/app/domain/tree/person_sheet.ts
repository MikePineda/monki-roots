import {
  exampleAncestorPaths,
  kinshipLabel,
  NO_PERSON,
  personIndex,
  type Kinship,
  type KinshipLocale,
  type ParentLineage,
  type TreeGraph,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import type { FamilyRecords, FamilyTie } from './family_records'
import { lifeEventView, type LifeEventView } from './life_event_view'
import { personBrief, type PersonBrief } from './person_brief'
import { personRef, type PersonRef } from './person_ref'
import type { ViewerPerspective } from './viewer_perspective'

/** Paths written out in full; `pathCount` says how many there are. */
export const EXAMPLE_PATHS = 3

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
export interface PersonSheet extends PersonBrief {
  givenName: string
  surname: string
  /** Attached sources; `null` when the export did not say. */
  sourceCount: number | null
  birth: LifeEventView | null
  death: LifeEventView | null
  parents: RelativeView[]
  partners: PartnerView[]
  /** Eldest first, like `siblings`. */
  children: RelativeView[]
  siblings: SiblingView[]
  kinship: { value: Kinship; label: Record<KinshipLocale, string> }
  /** Lines of descent from this ancestor to the viewer; 0 for anybody else, 1 for the viewer. */
  pathCount: bigint
  /** Some of them, shortest first, from the viewer up. */
  examplePaths: PersonRef[][]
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
  const kinship = viewer.kinshipOf(personId)
  const pathCount = viewer.pathsTo(personId)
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
    partners: family.partnersOf(personId).map(({ row: at, couple }) => ({
      ...personBrief(tree, at),
      marriage: lifeEventView(graph, couple.marriage),
    })),
    children: family.childrenOf(personId).map(relative).sort(eldestFirst),
    siblings: siblingRows(graph, row)
      .map((at) => ({ ...personBrief(tree, at), half: isHalfSibling(graph, row, at) }))
      .sort(eldestFirst),
    kinship: {
      value: kinship,
      label: {
        es: kinshipLabel(kinship, person.gender, 'es'),
        en: kinshipLabel(kinship, person.gender, 'en'),
      },
    },
    pathCount,
    examplePaths:
      pathCount === 0n
        ? []
        : exampleAncestorPaths(graph, viewer.viewerId, personId, EXAMPLE_PATHS).map((path) =>
            path.map((id) => personRef(graph.persons[personIndex(graph, id)]))
          ),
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

/** One side is known for both and differs: the same rule as `kinshipFrom`. */
function isHalfSibling({ fatherOf, motherOf }: TreeGraph, a: number, b: number): boolean {
  return [fatherOf, motherOf].some(
    (parentOf) =>
      parentOf[a] !== NO_PERSON && parentOf[b] !== NO_PERSON && parentOf[a] !== parentOf[b]
  )
}

/** Unknown years last, then by id. */
function eldestFirst(a: PersonBrief, b: PersonBrief): number {
  const yearA = a.year?.year ?? Number.MAX_SAFE_INTEGER
  const yearB = b.year?.year ?? Number.MAX_SAFE_INTEGER
  return yearA - yearB || (a.id < b.id ? -1 : 1)
}
