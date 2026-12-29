import { treePath } from '../address/tree_path'

/**
 * Where a personal link into a tree leads: `/t/glim/invitacion`. One word for both
 * languages: the address is copied from one device to another, whatever each speaks.
 */
export const ENTRY_LINK_PATH = 'invitacion'

/** What the server makes: a fixed beginning and 43 letters, digits, `-` and `_`. */
const SECRET = /^mr_in_[A-Za-z0-9_-]{43}$/

/** `/t/:slug/invitacion`, the page every link of a tree opens. */
export function entryLinkPath(slug: string): string {
  return `${treePath(slug)}/${ENTRY_LINK_PATH}`
}

/**
 * The address somebody sends to a relative. The secret is its fragment and nothing else
 * of it: a browser sends no fragment to any server, so neither a log, a proxy nor the
 * preview of a chat ever has it. Never put it in the path or in the query.
 */
export function entryLinkAddress(origin: string, slug: string, secret: string): string {
  return `${origin}${entryLinkPath(slug)}#${secret}`
}

/**
 * The secret in the fragment of an address (`location.hash`, with or without its `#`),
 * or `null` when the fragment is anything else: another text, a shortened secret, one
 * with something added. Whatever is not exactly a secret is never sent anywhere.
 */
export function readEntrySecret(fragment: string): string | null {
  const text = fragment.startsWith('#') ? fragment.slice(1) : fragment
  return SECRET.test(text) ? text : null
}
