import { plainText } from './plain_text.ts'

/**
 * The kinds of page of the web app, by the name each has in its catalogs. A note may
 * say from which one it was sent, and never more than that: no address, no choice.
 */
export const FEEDBACK_PAGES = [
  ...(['cover', 'thread', 'person', 'fan', 'search', 'facts', 'lineEnds'] as const),
  ...(['timeline', 'map', 'surnames', 'sky', 'journey', 'who', 'familyTree'] as const),
] as const

export type FeedbackPage = (typeof FEEDBACK_PAGES)[number]

/** `new` until whoever keeps the tree opens it, `seen`, and `done` once it is dealt with. */
export const FEEDBACK_STATES = ['new', 'seen', 'done'] as const

export type FeedbackState = (typeof FEEDBACK_STATES)[number]

export const FEEDBACK_TEXT_MAX = 1000

/** "Something is not right", as somebody inside a tree sends it. */
export interface FeedbackNote {
  /** Whom it is about, when it is about somebody. */
  personId: string | null
  /** The kind of page it was sent from. */
  page: FeedbackPage | null
  /** Plain text with its lines, 1 to 1000 characters. */
  text: string
}

const KEYS = ['personId', 'page', 'text']

/** Takes anything: it is read from a request and from a command. */
export function isFeedbackState(value: unknown): value is FeedbackState {
  return FEEDBACK_STATES.some((state) => state === value)
}

/**
 * Takes anything: it is read from a request. `null` for whatever is not a note: no
 * text or too much of it, a page that is not one of the list, an id that is not a
 * text, any other key. Whether the person is in the tree is for whoever has the tree
 * to say.
 */
export function readFeedbackNote(value: unknown): FeedbackNote | null {
  if (typeof value !== 'object' || value === null) return null
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return null
  if (Object.keys(value).some((key) => !KEYS.includes(key))) return null
  const { personId = null, page = null, text: typed } = value as Record<string, unknown>

  const text = plainText(typed, FEEDBACK_TEXT_MAX, true)
  if (text === null || text === '') return null
  if (page !== null && !FEEDBACK_PAGES.some((known) => known === page)) return null
  if (personId !== null && (typeof personId !== 'string' || personId === '')) return null
  return { personId, page: page as FeedbackPage | null, text }
}
