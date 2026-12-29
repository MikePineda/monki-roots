import type { DescendantViewer } from '../tree/descendant_viewer'

/**
 * What a visitor ended the first visit with: they are a person of the tree; they are not
 * in it and descend from one of its persons; they are something else to the family, near
 * somebody of the tree or not, perhaps with a few words; or they know nobody here.
 */
export type VisitorEnding =
  | { kind: 'person'; personId: string }
  | { kind: 'descendant'; viewer: DescendantViewer }
  | { kind: 'other'; personId: string | null; note: string | null }
  | { kind: 'nobody' }

/**
 * From whom the app draws the tree after that ending: the person, the descendant, or the
 * root of the tree. "Another relation" and "I know nobody here" place nobody: the tree is
 * drawn from its root, as after "not now", and the person somebody feels close to is said
 * to whoever keeps the tree, not taken for the viewer.
 */
export type DrawnFrom =
  | { kind: 'person'; personId: string }
  | { kind: 'descendant'; viewer: DescendantViewer }
  | { kind: 'root' }

export function drawnFrom(ending: VisitorEnding): DrawnFrom {
  if (ending.kind === 'person') return { kind: 'person', personId: ending.personId }
  if (ending.kind === 'descendant') return { kind: 'descendant', viewer: ending.viewer }
  return { kind: 'root' }
}
