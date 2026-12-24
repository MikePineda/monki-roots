import type { Kinship } from '../genealogy/kinship.ts'
import { kinshipLabel } from '../genealogy/kinship_label.ts'
import type { KinshipLocale } from '../genealogy/kinship_label.ts'
import { NO_PERSON } from '../genealogy/tree_graph.ts'
import type { Gender, TreeGraph } from '../genealogy/tree_graph.ts'
import type { ViewerPerspective } from './viewer_perspective.ts'

/** How somebody who is no blood relative is tied to the family of the viewer. */
export interface PartnerTie {
  /** The tree has a child of both. Without one it only says that they were a couple. */
  hadChildren: boolean
  /** What the partner is to the viewer; `null` when it is the viewer. */
  partner: Record<KinshipLocale, string> | null
}

/** What a person is to the viewer: the value, its name, and the tie the name leaves out. */
export interface KinshipView {
  value: Kinship
  label: Record<KinshipLocale, string>
  /** Only for partners of the viewer or of an ancestor. */
  tie: PartnerTie | null
}

export function kinshipView(graph: TreeGraph, viewer: ViewerPerspective, row: number): KinshipView {
  const value = viewer.kinshipOf(row)
  return {
    value,
    label: labels(value, graph.persons[row].gender),
    tie: ['spouse', 'spouseOfAncestor', 'unrelated'].includes(value.kind)
      ? partnerTie(graph, viewer, row)
      : null,
  }
}

/** Everybody with a child in common, in the order of their first one. */
export function coParentRows({ childrenOf, fatherOf, motherOf }: TreeGraph, row: number): number[] {
  const { offsets, values } = childrenOf
  const rows = new Set<number>()
  for (const child of values.subarray(offsets[row], offsets[row + 1])) {
    rows.add(fatherOf[child] === row ? motherOf[child] : fatherOf[child])
  }
  rows.delete(NO_PERSON)
  rows.delete(row)
  return [...rows]
}

/** The tie to the nearest one: the viewer, then the ancestor with fewest generations. */
function partnerTie(graph: TreeGraph, viewer: ViewerPerspective, row: number): PartnerTie | null {
  const coParents = coParentRows(graph, row)
  const { offsets, values } = graph.partnersOf
  const partners = values.subarray(offsets[row], offsets[row + 1])
  let nearest: { row: number; generations: number } | null = null
  for (const other of [...coParents, ...partners]) {
    const kinship = viewer.kinshipOf(other)
    const generations =
      kinship.kind === 'self' ? 0 : kinship.kind === 'ancestor' ? kinship.generations : null
    if (generations === null || (nearest && nearest.generations <= generations)) continue
    nearest = { row: other, generations }
  }
  if (nearest === null) return null
  return {
    hadChildren: coParents.includes(nearest.row),
    partner:
      nearest.generations === 0
        ? null
        : labels(viewer.kinshipOf(nearest.row), graph.persons[nearest.row].gender),
  }
}

function labels(kinship: Kinship, gender: Gender): Record<KinshipLocale, string> {
  return { es: kinshipLabel(kinship, gender, 'es'), en: kinshipLabel(kinship, gender, 'en') }
}
