import type { GrandparentBranch } from '@monkiroots/shared'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../tree/grandparent_slot'
import type { JourneyFilter } from './journey_filter'

export type JourneyLook = 'chart' | 'table'
/** The columns of the river: all of one height, or as high as the generation is large. */
export type RiverMode = 'share' | 'size'

/** What is chosen on the journey. */
export interface JourneyChoice extends JourneyFilter {
  /** The generation, from 1. */
  step: number
  river: RiverMode
  look: JourneyLook
  /** ISO 3166-1 alpha-2 of the country whose persons are open. */
  country: string | null
}

/** The query of the address. `null` leaves a parameter out. */
export interface JourneyQuery {
  step: string | null
  river: string | null
  look: string | null
  grandparent: string | null
  follow: string | null
  from: string | null
  country: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readJourneyAddress(query: {
  [Name in keyof JourneyQuery]?: unknown
}): JourneyChoice {
  const [follow, from] = [countryCode(query.follow), stepNumber(query.from)]
  return {
    step: stepNumber(query.step) ?? 1,
    river: query.river === 'size' ? 'size' : 'share',
    look: query.look === 'table' ? 'table' : 'chart',
    branch: grandparent(query.grandparent),
    follow: follow !== null && from !== null ? { countryCode: follow, from } : null,
    country: countryCode(query.country),
  }
}

/** Step numbers, modes and codes only: `?step=14&follow=ES&from=12&grandparent=2`. */
export function journeyQuery(choice: JourneyChoice): JourneyQuery {
  const { step, river, look, branch, follow, country } = choice
  return {
    step: step === 1 ? null : String(step),
    river: river === 'share' ? null : river,
    look: look === 'chart' ? null : look,
    grandparent: branch && String(GRANDPARENT_SLOTS[branch]),
    follow: follow && follow.countryCode,
    from: follow && String(follow.from),
    country,
  }
}

function stepNumber(value: unknown): number | null {
  return typeof value === 'string' && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : null
}

function countryCode(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value) ? value : null
}

function grandparent(value: unknown): GrandparentBranch | null {
  return GRANDPARENTS.find((branch) => String(GRANDPARENT_SLOTS[branch]) === value) ?? null
}
