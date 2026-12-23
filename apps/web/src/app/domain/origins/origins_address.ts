export type OriginsLook = 'chart' | 'table'
/** What the map draws: where people were born, or also the moves from parent to child. */
export type OriginsLayer = 'births' | 'moves'

/** What is chosen on the map of origins. */
export interface OriginsChoice {
  /** Signed; `null` is all of them. */
  century: number | null
  /** ISO 3166-1 alpha-2 of the selected country. */
  country: string | null
  /** How many pages of the persons born there are open, from 1. */
  pages: number
  layer: OriginsLayer
  look: OriginsLook
  /** Every country of the list, not only the first ones. */
  wholeList: boolean
}

/** The query of the address. `null` leaves a parameter out. */
export interface OriginsQuery {
  century: string | null
  country: string | null
  pages: string | null
  layer: string | null
  look: string | null
  all: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readOriginsAddress(query: {
  [Name in keyof OriginsQuery]?: unknown
}): OriginsChoice {
  const { century, country, pages, layer, look, all } = query
  return {
    century: typeof century === 'string' && /^-?[1-9]\d?$/.test(century) ? Number(century) : null,
    country: typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null,
    pages: typeof pages === 'string' && /^[1-9]\d{0,2}$/.test(pages) ? Number(pages) : 1,
    layer: layer === 'moves' ? 'moves' : 'births',
    look: look === 'table' ? 'table' : 'chart',
    wholeList: all === '1',
  }
}

/** Numbers and codes only: `?century=11&country=FR&pages=2`. */
export function originsQuery(choice: OriginsChoice): OriginsQuery {
  const { century, country, pages, layer, look, wholeList } = choice
  return {
    century: century === null ? null : String(century),
    country,
    pages: pages === 1 || country === null ? null : String(pages),
    layer: layer === 'births' ? null : layer,
    look: look === 'chart' ? null : look,
    all: wholeList ? '1' : null,
  }
}
