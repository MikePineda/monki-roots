import type { GrandparentBranch } from '@monkiroots/shared'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../tree/grandparent_slot'
import type { LineEndList } from './line_end_lists'

/** Persons in each page of a list. */
export const LINE_ENDS_PAGE = 50

/** Persons in sight of a list that nobody has opened yet: the nearest ones. */
export const LINE_ENDS_PREVIEW = 5

/** What is chosen on the page of the line ends. */
export interface LineEndsChoice {
  /** `null` shows every side of the family. */
  grandparent: GrandparentBranch | null
  /** How many pages of each list are open: going back finds the same row. 0 is its preview. */
  pages: Record<LineEndList, number>
}

/** The query of the address. `null` leaves a parameter out. */
export interface LineEndsQuery {
  grandparent: string | null
  ends: string | null
  half: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readLineEndsAddress(query: {
  [Name in keyof LineEndsQuery]?: unknown
}): LineEndsChoice {
  const slot = query.grandparent
  return {
    grandparent: GRANDPARENTS.find((branch) => String(GRANDPARENT_SLOTS[branch]) === slot) ?? null,
    pages: { ends: pages(query.ends), halfOpen: pages(query.half) },
  }
}

/** Positions only, never a name: `?grandparent=2&ends=3`. */
export function lineEndsQuery({ grandparent, pages }: LineEndsChoice): LineEndsQuery {
  return {
    grandparent: grandparent && String(GRANDPARENT_SLOTS[grandparent]),
    ends: pages.ends === 0 ? null : String(pages.ends),
    half: pages.halfOpen === 0 ? null : String(pages.halfOpen),
  }
}

function pages(value: unknown): number {
  return typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : 0
}
