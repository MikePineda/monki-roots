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
 * From whom the app draws the tree after that ending: the person, the descendant, or beside
 * somebody. "Another relation" places nobody: they see the tree from the place of the person
 * they chose and are not taken for them. "I know nobody here" chose nobody, and sees it from
 * its root.
 */
export type DrawnFrom =
  | { kind: 'person'; personId: string }
  | { kind: 'descendant'; viewer: DescendantViewer }
  | { kind: 'beside'; personId: string | null }

export function drawnFrom(ending: VisitorEnding): DrawnFrom {
  switch (ending.kind) {
    case 'person':
      return { kind: 'person', personId: ending.personId }
    case 'descendant':
      return { kind: 'descendant', viewer: ending.viewer }
    case 'other':
      return { kind: 'beside', personId: ending.personId }
    case 'nobody':
      return { kind: 'beside', personId: null }
  }
}
