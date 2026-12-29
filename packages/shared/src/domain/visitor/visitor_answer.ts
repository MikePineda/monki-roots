import { readLineCode } from './descendant_line.ts'
import { plainText } from './plain_text.ts'

/**
 * The side of the family of whoever the tree starts from that a visitor says they
 * belong to: the father's, the mother's, both, or they cannot tell.
 */
export const VISITOR_SIDES = ['paternal', 'maternal', 'both', 'unknown'] as const

export type VisitorSide = (typeof VISITOR_SIDES)[number]

export const VISITOR_NAME_MAX = 120
export const VISITOR_NOTE_MAX = 280

/**
 * Who a visitor says they are, exactly one of: a person of the tree; somebody the tree
 * does not have who descends from one of its persons, with a letter `m` or `f` for
 * each of one to three steps up (`through`, the ancestor last) and the partner they
 * also descend from; or another relation, perhaps close to a person, in their words.
 */
export type VisitorIdentity =
  | { kind: 'person'; personId: string }
  | { kind: 'descendant'; ancestor: string; through: string; partner: string | null }
  | { kind: 'other'; personId: string | null; note: string | null }

/** What a visitor says about themselves. */
export interface VisitorAnswer {
  /** As they typed it, as plain text; `null` when they typed none. */
  name: string | null
  /** `null` when they were not asked. */
  side: VisitorSide | null
  identity: VisitorIdentity
}

const ANSWER_KEYS = ['name', 'side', 'identity']
const IDENTITY_KEYS = {
  person: ['kind', 'personId'],
  descendant: ['kind', 'ancestor', 'through', 'partner'],
  other: ['kind', 'personId', 'note'],
}

/**
 * Takes anything: it is read from a request. `null` for whatever is not an answer: a
 * name or a note that is too long, a side that is not one of the four, an identity
 * that is none of the three or says more than its kind, a line that is not one to
 * three letters `m` and `f`, a partner who is the ancestor. Whether the persons it
 * names are in the tree is for whoever has the tree to say (`personsOfVisitor`).
 */
export function readVisitorAnswer(value: unknown): VisitorAnswer | null {
  const answer = plainObject(value, ANSWER_KEYS)
  if (answer === null) return null
  const name = optionalText(answer.name, VISITOR_NAME_MAX)
  const side = answer.side ?? null
  const identity = readIdentity(answer.identity)
  if (name === undefined || identity === null) return null
  if (side !== null && !VISITOR_SIDES.some((known) => known === side)) return null
  return { name, side: side as VisitorSide | null, identity }
}

/** Everybody an answer names, each of whom has to be in the tree it is given to. */
export function personsOfVisitor(identity: VisitorIdentity): string[] {
  if (identity.kind === 'person') return [identity.personId]
  if (identity.kind === 'other') return identity.personId === null ? [] : [identity.personId]
  return identity.partner === null ? [identity.ancestor] : [identity.ancestor, identity.partner]
}

function readIdentity(value: unknown): VisitorIdentity | null {
  const kind = plainObject(value, ['kind'], false)?.kind
  if (kind !== 'person' && kind !== 'descendant' && kind !== 'other') return null
  const said = plainObject(value, IDENTITY_KEYS[kind])
  if (said === null) return null

  if (kind === 'person') {
    const personId = personIdOf(said.personId)
    return personId === null ? null : { kind, personId }
  }
  if (kind === 'descendant') {
    const ancestor = personIdOf(said.ancestor)
    const partner = (said.partner ?? null) === null ? null : personIdOf(said.partner)
    const isPartnerRead = (said.partner ?? null) === null || partner !== null
    if (ancestor === null || readLineCode(said.through) === null) return null
    if (!isPartnerRead || partner === ancestor) return null
    return { kind, ancestor, through: said.through as string, partner }
  }
  const personId = (said.personId ?? null) === null ? null : personIdOf(said.personId)
  const note = optionalText(said.note, VISITOR_NOTE_MAX)
  if (note === undefined || ((said.personId ?? null) !== null && personId === null)) return null
  return { kind, personId, note }
}

/** `null` for none typed, `undefined` for what cannot be kept. */
function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined || value === null) return null
  const text = plainText(value, max)
  return text === null ? undefined : text === '' ? null : text
}

function personIdOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

/** The object when it is a plain one; with `strict`, only when it has no key besides `keys`. */
function plainObject(
  value: unknown,
  keys: readonly string[],
  strict = true
): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null) return null
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return null
  if (strict && Object.keys(value).some((key) => !keys.includes(key))) return null
  return value as Record<string, unknown>
}
