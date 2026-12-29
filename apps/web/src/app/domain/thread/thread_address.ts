import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../tree/grandparent_slot'

/** What is chosen on the thread screen. */
export interface ThreadChoice {
  /** `null` until somebody chooses: the screen then takes the one who reaches farthest. */
  grandparent: GrandparentBranch | null
  ranking: LineRanking
  /** Position in the list of lines, from 0. */
  line: number
  /** Everybody, instead of the first ones and the oldest. */
  whole: boolean
}

/** The query of the address. `null` leaves a parameter out. */
export interface ThreadQuery {
  grandparent: string | null
  ranking: string | null
  line: string | null
  whole: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readThreadAddress(query: {
  [Name in keyof ThreadQuery]?: unknown
}): ThreadChoice {
  const slot = query.grandparent
  const line = typeof query.line === 'string' && /^[1-9]\d?$/.test(query.line) ? query.line : '1'
  return {
    grandparent: GRANDPARENTS.find((branch) => String(GRANDPARENT_SLOTS[branch]) === slot) ?? null,
    ranking: query.ranking === 'documented' ? 'documented' : 'total',
    line: Number(line) - 1,
    whole: query.whole === '1',
  }
}

/** Positions only, never a name: `?grandparent=2&ranking=documented&line=3&whole=1`. */
export function threadQuery({ grandparent, ranking, line, whole }: ThreadChoice): ThreadQuery {
  return {
    grandparent: grandparent && String(GRANDPARENT_SLOTS[grandparent]),
    ranking: ranking === 'total' ? null : ranking,
    line: line === 0 ? null : String(line + 1),
    whole: whole ? '1' : null,
  }
}
