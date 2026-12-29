import { isSameDescendant, type DescendantViewer } from '../tree/descendant_viewer'
import { readRememberedViewer } from '../tree/remembered_viewer'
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
  /** "Are you a child of …?", about a person a link names as an ancestor of its reader. */
  | { kind: 'invitedDescendant'; of: DescendantViewer }

/**
 * A link asks about its person on any device that does not see the tree as it says
 * already. "Are you …?" is asked about the living whom the served tree has and about
 * nobody else: whoever died does not open a link, and an id from elsewhere means nothing
 * here. "Are you a child of …?" is asked about anybody the served tree has, alive or not:
 * the dead have descendants. Without such a link the only question is the first one, and
 * whoever answered it is not asked again while the tree still has whom they chose, or the
 * ancestor they said they descend from.
 */
export function viewerQuestion(device: {
  /** What this device answered: a person, a descendant of one or "not now"; `null` while it never did. */
  remembered: string | null
  /** What the address says about the reader. */
  invitation: Invitation | null
  personIds: readonly string[]
  /** Who of them is alive, as the tree says it. */
  livingIds: ReadonlySet<string>
}): ViewerQuestion {
  const { invitation, personIds } = device
  const answer = standingAnswer(device.remembered, personIds)
  if (invitation !== null && !isAnswered(invitation, answer) && isAsked(invitation, device)) {
    return invitation.kind === 'self'
      ? { kind: 'invited', personId: invitation.personId }
      : {
          kind: 'invitedDescendant',
          of: { personId: invitation.personId, steps: invitation.steps },
        }
  }
  return answer === null ? { kind: 'who' } : { kind: 'none' }
}

/** The device already sees the tree as the link says. */
function isAnswered(invitation: Invitation, answer: string | null): boolean {
  if (invitation.kind === 'self') return invitation.personId === answer
  const kept = readRememberedViewer(answer)
  return kept.kind === 'descendant' && isSameDescendant(kept.of, invitation)
}

/** Each kind of invitation says whom it may be about. */
function isAsked(
  invitation: Invitation,
  tree: { personIds: readonly string[]; livingIds: ReadonlySet<string> }
): boolean {
  const isServed = tree.personIds.includes(invitation.personId)
  return invitation.kind === 'self' ? isServed && tree.livingIds.has(invitation.personId) : isServed
}
