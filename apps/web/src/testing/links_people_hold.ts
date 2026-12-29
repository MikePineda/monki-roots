import { treePath } from '../app/domain/address/tree_path'
import {
  ANCESTOR_KEY,
  GENERATIONS_KEY,
  INVITED_KEY,
  PARTNER_KEY,
  THROUGH_KEY,
  type DescendantInvitation,
} from '../app/domain/invitation/invitation_address'
import { lineCode } from '../app/domain/tree/descendant_line'
import { shareablePersonId } from '../app/domain/tree/device_only_person'

// The links with a person in them, exactly as the app wrote them until one link let the
// whole family in. Relatives have them in their chats: what these write has to be read.

/**
 * The cover of a tree for somebody who is probably that person. It carries an id and
 * nothing else: no name, and never the passphrase, which travels apart.
 */
export function invitationAddress(origin: string, slug: string, personId: string): string {
  return `${origin}${treePath(slug)}?${INVITED_KEY}=${encodeURIComponent(personId)}`
}

/**
 * The cover of a tree for a child, a grandchild or a great-grandchild of one of its
 * persons: ids and letters, no name and never the passphrase. With a line it says all a
 * viewer is made of; without one (`null`) it says how far below, and its reader is asked
 * the rest. `null` for an ancestor or a partner who exists on a device only, whom no
 * link can name.
 */
export function descendantInvitationAddress(
  origin: string,
  slug: string,
  invited: Pick<DescendantInvitation, 'personId' | 'steps' | 'line' | 'partnerId'>
): string | null {
  const id = shareablePersonId(invited.personId)
  if (id === null) return null
  const query = [`${ANCESTOR_KEY}=${encodeURIComponent(id)}`]
  if (invited.line === null) {
    if (invited.steps !== 1) query.push(`${GENERATIONS_KEY}=${invited.steps}`)
  } else {
    query.push(`${THROUGH_KEY}=${lineCode(invited.line)}`)
    if (invited.partnerId !== null) {
      const partner = shareablePersonId(invited.partnerId)
      if (partner === null) return null
      query.push(`${PARTNER_KEY}=${encodeURIComponent(partner)}`)
    }
  }
  return `${origin}${treePath(slug)}?${query.join('&')}`
}
