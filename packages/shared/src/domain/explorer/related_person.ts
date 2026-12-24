import type { AnnotatedTree } from './annotated_tree.ts'
import { kinshipView, type KinshipView } from './kinship_view.ts'
import { personBrief, type PersonBrief } from './person_brief.ts'
import type { ViewerPerspective } from './viewer_perspective.ts'

/** Somebody in a list, with what they are to the viewer. */
export interface RelatedPerson extends PersonBrief {
  kinship: KinshipView
}

export function relatedPerson(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  row: number
): RelatedPerson {
  return { ...personBrief(tree, row), kinship: kinshipView(tree.graph, viewer, row) }
}
