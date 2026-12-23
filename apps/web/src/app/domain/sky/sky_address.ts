import { MOST_CONSTELLATIONS } from './constellation'

/** What is chosen on the page of the star chart. The selected star is not here: it stays in the page. */
export interface SkyChoice {
  look: 'chart' | 'table'
  /** The open group of the table: 0 for the nearest, then the constellations. */
  open: number | null
  /** The open group starts from this generation; `null` for all of it. */
  from: number | null
  /** How many of its pages are open, from 1: going back finds the same row. */
  pages: number
}

/** The query of the address. `null` leaves a parameter out. */
export interface SkyQuery {
  look: string | null
  open: string | null
  from: string | null
  pages: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readSkyAddress(query: { [Name in keyof SkyQuery]?: unknown }): SkyChoice {
  const open = number(query.open)
  return {
    look: query.look === 'table' ? 'table' : 'chart',
    open: open !== null && open <= MOST_CONSTELLATIONS ? open : null,
    from: number(query.from),
    pages: Math.max(1, number(query.pages) ?? 1),
  }
}

/** Numbers only, never a name nor a surname: `?look=table&open=3&from=12`. */
export function skyQuery({ look, open, from, pages }: SkyChoice): SkyQuery {
  const text = (value: number | null) => (value === null ? null : String(value))
  return {
    look: look === 'chart' ? null : look,
    open: text(open),
    from: text(from),
    pages: pages === 1 ? null : String(pages),
  }
}

function number(value: unknown): number | null {
  return typeof value === 'string' && /^\d{1,3}$/.test(value) ? Number(value) : null
}
