/** How far below a person of the tree a viewer may say they are: child, grandchild, great-grandchild. */
export const DESCENDANT_STEPS = [1, 2, 3] as const

export type DescendantSteps = (typeof DESCENDANT_STEPS)[number]

/**
 * Somebody the tree does not have, by the nearest person it does: their mother or father
 * (1 step), a grandparent (2) or a great-grandparent (3). Nothing else is known of them.
 */
export interface DescendantViewer {
  /** The ancestor who is in the tree. */
  personId: string
  steps: DescendantSteps
}

/** Takes anything: it is read from storage, from an address and from a message. */
export function isDescendantSteps(value: unknown): value is DescendantSteps {
  return DESCENDANT_STEPS.some((steps) => steps === value)
}

export function isSameDescendant(a: DescendantViewer | null, b: DescendantViewer | null): boolean {
  return a?.personId === b?.personId && a?.steps === b?.steps
}
