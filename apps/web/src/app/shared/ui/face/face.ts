import type { BranchSlot } from '../branch/branch'

/** Where the portrait of a person is, and its own size in pixels. */
export interface FaceImage {
  src: string
  width: number
  height: number
}

/**
 * What stands in the circle of a person. Everybody has one: the portrait, or the initials on
 * the tint of their branch, or a dashed ring for somebody who is not in the tree.
 */
export interface Face {
  portrait?: FaceImage | null
  /** One or two letters, or "Tú" for whoever looks and is not in the tree. */
  initials?: string
  /** The grandparent the person descends from. Without a single one the wash is warm. */
  branch?: BranchSlot
  /** Not in the tree: an empty dashed ring, and words beside it say who is missing. */
  missing?: boolean
  /** Whoever looks at the tree: a ring of ink around the face. */
  you?: boolean
}
