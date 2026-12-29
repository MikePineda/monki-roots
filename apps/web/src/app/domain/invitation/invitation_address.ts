import { treePath } from '../address/tree_path'
import {
  isDescendantSteps,
  lineCode,
  readLineCode,
  type DescendantLine,
  type DescendantSteps,
} from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import { shareablePersonId } from '../tree/device_only_person'

/**
 * Whom an address takes its reader for: `/t/glim?you=p7`. English in both languages,
 * like every key, and its value is the id that the page of a person has in its path.
 */
export const INVITED_KEY = 'you'
/**
 * Whose descendant an address takes its reader for: `/t/glim?ancestor=p7&through=mf` is for
 * a child of a daughter of p7 ("my mother's father"). Keys of their own and not a value of
 * `you`: a copy of the app from before them asks nothing about a link it cannot read,
 * where it would have asked "Are you p7?".
 */
export const ANCESTOR_KEY = 'ancestor'
/**
 * Through whom, from the reader up: a letter `m` or `f` for each step, the ancestor last.
 * Not `line`, which is the thread's own key for the line it shows.
 */
export const THROUGH_KEY = 'through'
/** Who had with the ancestor the child the reader descends from, when the tree has them too. */
export const PARTNER_KEY = 'partner'
/**
 * How far below, for a link whose sender did not say through whom: 1 for a child, which
 * is the default and left out, 2 or 3. Whoever opens such a link is asked the rest.
 */
export const GENERATIONS_KEY = 'generations'

/** The reader is not in the tree and descends from a person of it. */
export interface DescendantInvitation {
  kind: 'descendant'
  personId: string
  steps: DescendantSteps
  /** `null` when the link does not say through whom: its reader does. */
  line: DescendantLine | null
  /** Said together with the line; `null` without one, and for nobody. */
  partnerId: string | null
}

/**
 * What an address says about whoever opens it: the reader is this person (`self`), or
 * the reader is not in the tree and descends from this person (`descendant`). Another
 * thing to say is another key of the query and another kind here.
 */
export type Invitation = { kind: 'self'; personId: string } | DescendantInvitation

/**
 * Every key of an invitation. The layout takes them out of any address of a tree, so no
 * page may keep a choice of its own under one of them (`architecture.spec.ts`).
 */
export const INVITATION_KEYS = [
  INVITED_KEY,
  ANCESTOR_KEY,
  THROUGH_KEY,
  PARTNER_KEY,
  GENERATIONS_KEY,
] as const
const KEYS = INVITATION_KEYS
type InvitationKey = (typeof KEYS)[number]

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

/** The whole of an invitation for a descendant is a viewer; `null` while its reader has to say the rest. */
export function invitedViewer(invitation: DescendantInvitation): DescendantViewer | null {
  const { personId, line, partnerId } = invitation
  return line === null ? null : { personId, line, partnerId }
}

/**
 * What cannot be an id invites nobody, and neither does an id that only a device has. A
 * key written twice is no invitation either, and neither is an address with both a reader
 * and an ancestor: one that says two things about its reader says none. A line or a
 * distance that is not written as it should be invites nobody: it does not fall back to a
 * child, which would ask what the sender never meant. So does a line beside a distance
 * that is not its own, and a partner without a line.
 */
export function readInvitation(query: InvitationQuery): Invitation | null {
  const you = query[INVITED_KEY]
  const says = (key: InvitationKey) => query[key] !== undefined && query[key] !== null
  if (says(INVITED_KEY)) {
    if (KEYS.some((key) => key !== INVITED_KEY && says(key))) return null
    const isSomebody = typeof you === 'string' && you !== '' && shareablePersonId(you) !== null
    return isSomebody ? { kind: 'self', personId: you } : null
  }
  const personId = writtenId(query[ANCESTOR_KEY])
  if (personId === null) return null
  const said = says(GENERATIONS_KEY) ? writtenSteps(query[GENERATIONS_KEY]) : undefined
  if (said === null) return null
  if (!says(THROUGH_KEY)) {
    if (says(PARTNER_KEY)) return null
    return { kind: 'descendant', personId, steps: said ?? 1, line: null, partnerId: null }
  }
  const line = readLineCode(query[THROUGH_KEY])
  const partnerId = says(PARTNER_KEY) ? writtenId(query[PARTNER_KEY]) : null
  const isWhole = line !== null && (said === undefined || said === line.length)
  if (!isWhole || (says(PARTNER_KEY) && (partnerId === null || partnerId === personId))) return null
  const steps = line.length as DescendantSteps
  return { kind: 'descendant', personId, steps, line, partnerId }
}

/** The address has a key of an invitation, whatever it says: one that asks nothing is taken out too. */
export function carriesInvitation(query: InvitationQuery): boolean {
  return KEYS.some((key) => query[key] !== undefined && query[key] !== null)
}

/** The query that takes the invitation out of an address and leaves the rest. */
export function withoutInvitation(): Record<InvitationKey, null> {
  return {
    ...{ [INVITED_KEY]: null, [ANCESTOR_KEY]: null, [THROUGH_KEY]: null },
    ...{ [PARTNER_KEY]: null, [GENERATIONS_KEY]: null },
  }
}

/** An id of a person of a tree, as an address writes it. */
function writtenId(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? shareablePersonId(value) : null
}

/** One digit from 1 to 3, as the address of an invitation writes it. */
function writtenSteps(value: unknown): DescendantSteps | null {
  const steps = typeof value === 'string' && /^[0-9]$/.test(value) ? Number(value) : null
  return isDescendantSteps(steps) ? steps : null
}
