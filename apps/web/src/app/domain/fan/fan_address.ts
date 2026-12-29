/** What the sectors of a fan are coloured by. */
export const FAN_COLOURS = [
  'grandparent',
  'country',
  'century',
  'longevity',
  'completeness',
] as const
export type FanColour = (typeof FAN_COLOURS)[number]

export type FanLook = 'chart' | 'table'

/** The grandparents: the nearest generation that everybody wants to see whole. */
const FIRST_LISTED = 2

/** What is chosen on the fan page. The centre is in the path. */
export interface FanChoice {
  colour: FanColour
  look: FanLook
  /** Ahnentafel number of the selected place, seen from the centre. */
  place: number | null
  /** Position in the list of countries, from 0. */
  country: number
  /** The one that the list reads, where it reads one at a time. */
  generation: number
}

/** The query of the address. `null` leaves a parameter out. */
export interface FanQuery {
  colour: string | null
  /** Not `view`: the route's own `data.view` would win over it. */
  look: string | null
  place: string | null
  country: string | null
  gen: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readFanAddress(query: { [Name in keyof FanQuery]?: unknown }): FanChoice {
  return {
    colour: FAN_COLOURS.find((colour) => colour === query.colour) ?? 'grandparent',
    look: query.look === 'table' ? 'table' : 'chart',
    place: count(query.place),
    country: (count(query.country) ?? 1) - 1,
    generation: query.gen === '0' ? 0 : (count(query.gen) ?? FIRST_LISTED),
  }
}

/** Positions only, never a name or a place: `?colour=country&country=2&place=9`. */
export function fanQuery({ colour, look, place, country, generation }: FanChoice): FanQuery {
  return {
    colour: colour === 'grandparent' ? null : colour,
    look: look === 'chart' ? null : look,
    place: place === null ? null : String(place),
    country: country === 0 || colour !== 'country' ? null : String(country + 1),
    gen: generation === FIRST_LISTED ? null : String(generation),
  }
}

function count(value: unknown): number | null {
  return typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : null
}
