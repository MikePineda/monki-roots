import type { GrandparentBranch } from '@monkiroots/shared'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../tree/grandparent_slot'

/** What is chosen on the timeline. */
export interface TimelineChoice {
  /** Signed; `null` until somebody chooses one. */
  year: number | null
  /** How many pages of the persons alive that year are open; 0 is the preview. */
  pages: number
  /** Whose line is drawn; `null` takes the one who reaches farthest. */
  grandparent: GrandparentBranch | null
  /** The whole line instead of its nearest part. */
  wholeLine: boolean
}

/** The query of the address. `null` leaves a parameter out. */
export interface TimelineQuery {
  year: string | null
  pages: string | null
  grandparent: string | null
  whole: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readTimelineAddress(query: {
  [Name in keyof TimelineQuery]?: unknown
}): TimelineChoice {
  const { year, pages, grandparent, whole } = query
  return {
    year: typeof year === 'string' && /^-?[1-9]\d{0,3}$/.test(year) ? Number(year) : null,
    pages: typeof pages === 'string' && /^[1-9]\d{0,2}$/.test(pages) ? Number(pages) : 0,
    grandparent:
      GRANDPARENTS.find((branch) => String(GRANDPARENT_SLOTS[branch]) === grandparent) ?? null,
    wholeLine: whole === '1',
  }
}

/** Numbers only, never a name: `?year=1650&pages=2&grandparent=3`. */
export function timelineQuery(choice: TimelineChoice): TimelineQuery {
  const { year, pages, grandparent, wholeLine } = choice
  return {
    year: year === null ? null : String(year),
    pages: pages === 0 ? null : String(pages),
    grandparent: grandparent && String(GRANDPARENT_SLOTS[grandparent]),
    whole: wholeLine ? '1' : null,
  }
}
