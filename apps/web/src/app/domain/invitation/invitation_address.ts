import { treePath } from '../address/tree_path'
import { isDescendantSteps, type DescendantViewer } from '../tree/descendant_viewer'
import { shareablePersonId } from '../tree/device_only_person'

/**
 * Whom an address takes its reader for: `/t/glim?you=p7`. English in both languages,
 * like every key, and its value is the id that the page of a person has in its path.
 */
export const INVITED_KEY = 'you'
/**
 * Whose descendant an address takes its reader for: `/t/glim?ancestor=p7&generations=2` is
 * for a grandchild of p7. Keys of their own and not a value of `you`: a copy of the app
 * from before them asks nothing about a link it cannot read, where it would have asked
 * "Are you p7?".
 */
export const ANCESTOR_KEY = 'ancestor'
/** How far below: 1 for a child, which is the default and left out, 2 or 3. */
export const GENERATIONS_KEY = 'generations'

/**
 * What an address says about whoever opens it: the reader is this person (`self`), or
 * the reader is not in the tree and descends from this person (`descendant`). Another
 * thing to say is another key of the query and another kind here.
 */
export type Invitation =
  { kind: 'self'; personId: string } | ({ kind: 'descendant' } & DescendantViewer)

type InvitationKey = typeof INVITED_KEY | typeof ANCESTOR_KEY | typeof GENERATIONS_KEY

/** The keys of an invitation as an address has them: anything, because anybody can edit one. */
export type InvitationQuery = Readonly<Partial<Record<InvitationKey, unknown>>>

/**
 * The cover of a tree for somebody who is probably that person. It carries an id and
 * nothing else: no name, and never the passphrase, which travels apart.
 */
export function invitationAddress(origin: string, slug: string, personId: string): string {
  return `${origin}${treePath(slug)}?${INVITED_KEY}=${encodeURIComponent(personId)}`
}

/**
 * The cover of a tree for a child, a grandchild or a great-grandchild of one of its
 * persons: an id and a number, no name and never the passphrase. `null` for an ancestor
 * who exists on a device only, whom no link can name.
 */
export function descendantInvitationAddress(
  origin: string,
  slug: string,
  { personId, steps }: DescendantViewer
): string | null {
  const id = shareablePersonId(personId)
  if (id === null) return null
  const generations = steps === 1 ? '' : `&${GENERATIONS_KEY}=${steps}`
  return `${origin}${treePath(slug)}?${ANCESTOR_KEY}=${encodeURIComponent(id)}${generations}`
}

/**
 * What cannot be an id invites nobody, and neither does an id that only a device has. A key written twice is no invitation either, and
 * neither is an address with both a reader and an ancestor: one that says two things about
 * its reader says none. A distance that is not written as 1, 2 or 3 invites nobody: it
 * does not fall back to a child, which would ask what the sender never meant.
 */
export function readInvitation(query: InvitationQuery): Invitation | null {
  const you = query[INVITED_KEY]
  const ancestor = query[ANCESTOR_KEY]
  const generations = query[GENERATIONS_KEY]
  const says = (value: unknown) => value !== undefined && value !== null
  if (says(you)) {
    if (says(ancestor) || says(generations)) return null
    const isSomebody = typeof you === 'string' && you !== '' && shareablePersonId(you) !== null
    return isSomebody ? { kind: 'self', personId: you } : null
  }
  if (typeof ancestor !== 'string' || ancestor === '' || shareablePersonId(ancestor) === null) {
    return null
  }
  const steps = says(generations) ? writtenSteps(generations) : 1
  return isDescendantSteps(steps) ? { kind: 'descendant', personId: ancestor, steps } : null
}

/** The address has a key of an invitation, whatever it says: one that asks nothing is taken out too. */
export function carriesInvitation(query: InvitationQuery): boolean {
  return [INVITED_KEY, ANCESTOR_KEY, GENERATIONS_KEY].some(
    (key) => query[key as InvitationKey] !== undefined && query[key as InvitationKey] !== null
  )
}

/** The query that takes the invitation out of an address and leaves the rest. */
export function withoutInvitation(): Record<InvitationKey, null> {
  return { [INVITED_KEY]: null, [ANCESTOR_KEY]: null, [GENERATIONS_KEY]: null }
}

/** One digit, as the address of an invitation writes it. */
function writtenSteps(value: unknown): number | null {
  return typeof value === 'string' && /^[0-9]$/.test(value) ? Number(value) : null
}
