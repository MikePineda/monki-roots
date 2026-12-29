import { treePath } from '../address/tree_path'

/**
 * Whom an address takes its reader for: `/t/glim?you=p7`. English in both languages,
 * like every key, and its value is the id that the page of a person has in its path.
 */
export const INVITED_KEY = 'you'

/**
 * What an address says about whoever opens it. One kind so far, the reader is this
 * person; another thing to say is another key of the query and another kind here.
 */
export interface Invitation {
  kind: 'self'
  personId: string
}

/** The keys of an invitation as an address has them: anything, because anybody can edit one. */
export type InvitationQuery = Readonly<Partial<Record<typeof INVITED_KEY, unknown>>>

/**
 * The cover of a tree for somebody who is probably that person. It carries an id and
 * nothing else: no name, and never the passphrase, which travels apart.
 */
export function invitationAddress(origin: string, slug: string, personId: string): string {
  return `${origin}${treePath(slug)}?${INVITED_KEY}=${encodeURIComponent(personId)}`
}

/**
 * What cannot be an id invites nobody. A key written twice is no invitation either: an
 * address that says two things about its reader says none.
 */
export function readInvitation(query: InvitationQuery): Invitation | null {
  const you = query[INVITED_KEY]
  return typeof you === 'string' && you !== '' ? { kind: 'self', personId: you } : null
}

/** The address has a key of an invitation, whatever it says: one that asks nothing is taken out too. */
export function carriesInvitation(query: InvitationQuery): boolean {
  return query[INVITED_KEY] !== undefined && query[INVITED_KEY] !== null
}

/** The query that takes the invitation out of an address and leaves the rest. */
export function withoutInvitation(): Record<typeof INVITED_KEY, null> {
  return { [INVITED_KEY]: null }
}
