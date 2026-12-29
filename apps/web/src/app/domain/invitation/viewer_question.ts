import { standingAnswer } from '../tree/viewer_choice'
import type { Invitation } from './invitation_address'

/** What a device is asked before it sees the pages of a tree. */
export type ViewerQuestion =
  /** Nothing: it goes straight on. */
  | { kind: 'none' }
  /** "Who am I?", on a device that has no answer for this tree. */
  | { kind: 'who' }
  /** "Are you …?", about the person a link names. Only the answer changes the viewer. */
  | { kind: 'invited'; personId: string }

/**
 * A link asks about its person on any device that does not see the tree as them already.
 * It asks about the living whom the served tree has and about nobody else: whoever died
 * does not open a link, and an id from elsewhere means nothing here. Without such a link
 * the only question is the first one, and whoever answered it is not asked again while
 * the tree still has whom they chose.
 */
export function viewerQuestion(device: {
  /** What this device answered, a person or "not now"; `null` while it never did. */
  remembered: string | null
  /** What the address says about the reader. */
  invitation: Invitation | null
  personIds: readonly string[]
  /** Who of them is alive, as the tree says it. */
  livingIds: ReadonlySet<string>
}): ViewerQuestion {
  const { invitation, personIds } = device
  const answer = standingAnswer(device.remembered, personIds)
  if (invitation !== null && invitation.personId !== answer && isAsked(invitation, device)) {
    return { kind: 'invited', personId: invitation.personId }
  }
  return answer === null ? { kind: 'who' } : { kind: 'none' }
}

/** Each kind of invitation says whom it may be about. */
function isAsked(
  invitation: Invitation,
  tree: { personIds: readonly string[]; livingIds: ReadonlySet<string> }
): boolean {
  return tree.personIds.includes(invitation.personId) && tree.livingIds.has(invitation.personId)
}
