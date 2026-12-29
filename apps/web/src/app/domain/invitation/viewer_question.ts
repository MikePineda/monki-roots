/** What a device is asked before it sees the pages of a tree. */
export type ViewerQuestion =
  /** Nothing: it goes straight on. */
  | { kind: 'none' }
  /** "Who am I?", on a device that remembers nobody for this tree. */
  | { kind: 'who' }
  /** "Are you …?", about the person a link names. Only the answer changes the viewer. */
  | { kind: 'invited'; personId: string }

/**
 * A link asks about its person on any device that does not see the tree as them already,
 * and never about somebody the served tree does not have. Without a link the only
 * question is the first one, and whoever answered it once is not asked again.
 */
export function viewerQuestion(device: {
  /** What this device answered, a person or "not now"; `null` while it never did. */
  remembered: string | null
  /** Whom the address takes the reader for. */
  invited: string | null
  personIds: readonly string[]
}): ViewerQuestion {
  const { remembered, invited, personIds } = device
  if (invited !== null && invited !== remembered && personIds.includes(invited)) {
    return { kind: 'invited', personId: invited }
  }
  return remembered === null ? { kind: 'who' } : { kind: 'none' }
}
