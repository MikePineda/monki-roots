import { isDescendantSteps, type DescendantViewer } from './descendant_viewer'

/** What a device answered to "who are you?" in a tree. */
export type RememberedViewer =
  /** It was never asked, or the tree was closed since. */
  | { kind: 'unasked' }
  /** "Not now": the tree is seen as its root. */
  | { kind: 'nobody' }
  | { kind: 'person'; personId: string }
  /** Somebody the tree does not have, who said whose descendant they are. */
  | { kind: 'descendant'; of: DescendantViewer }

/**
 * A descendant is kept as one text, in the place of the id of a person. It begins with a
 * space, which no id does, so a copy of the app from before this reads "somebody the tree
 * no longer has" and shows the tree as its root.
 */
const DESCENDANT = /^ descendant:([123]):(.+)$/s

export function rememberedDescendant({ personId, steps }: DescendantViewer): string {
  return ` descendant:${steps}:${personId}`
}

/** `null` is a device that remembers nothing; the empty text is "not now". */
export function readRememberedViewer(kept: string | null): RememberedViewer {
  if (kept === null) return { kind: 'unasked' }
  if (kept === '') return { kind: 'nobody' }
  const [, steps, personId] = DESCENDANT.exec(kept) ?? []
  const distance = Number(steps)
  return personId !== undefined && isDescendantSteps(distance)
    ? { kind: 'descendant', of: { personId, steps: distance } }
    : { kind: 'person', personId: kept }
}
