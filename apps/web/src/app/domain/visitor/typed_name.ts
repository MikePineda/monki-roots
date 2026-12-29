import type { VisitorSide } from '@monkiroots/shared'

/** More letters than a full name has: what is typed or pasted is cut there before any work. */
export const LONGEST_TYPED_NAME = 400
/** More words than a full name has. */
export const MOST_TYPED_WORDS = 12

/**
 * The last page of an answer that anybody may ask for, counted from 0. An answer has each
 * person or couple of a tree a few times at most, so even in pages of one it ends long
 * before a million in any tree a browser can hold. A page past the end of an answer is
 * empty, and costs what the first one does.
 */
export const LAST_PAGE_ASKED = 999_999

/**
 * A full name as a visitor typed it, the side of the root's family they said they are on,
 * and which part of the answer is wanted: `limit` of them, from page `page`, which counts
 * from 0 and goes no further than `LAST_PAGE_ASKED`.
 */
export interface TypedName {
  name: string
  side: VisitorSide
  limit: number
  page: number
}

/**
 * As much of a typed name as anybody reads. Whoever binds a field of a screen sends this,
 * and whoever reads the name cuts it the same: one length for both.
 */
export function typedNameRead(text: string): string {
  return text.slice(0, LONGEST_TYPED_NAME)
}
