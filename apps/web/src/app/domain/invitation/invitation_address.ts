import { treePath } from '../address/tree_path'

/**
 * Whom an address takes its reader for: `/t/glim?you=p7`. English in both languages,
 * like every key, and its value is the id that the page of a person has in its path.
 */
export const INVITED_KEY = 'you'

/**
 * The cover of a tree for somebody who is probably that person. It carries an id and
 * nothing else: no name, and never the passphrase, which travels apart.
 */
export function invitationAddress(origin: string, slug: string, personId: string): string {
  return `${origin}${treePath(slug)}?${INVITED_KEY}=${encodeURIComponent(personId)}`
}

/** Takes anything, because anybody can edit an address: what cannot be an id invites nobody. */
export function readInvitation(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

/** The query that takes the invitation out of an address and leaves the rest. */
export function withoutInvitation(): Record<typeof INVITED_KEY, null> {
  return { [INVITED_KEY]: null }
}
