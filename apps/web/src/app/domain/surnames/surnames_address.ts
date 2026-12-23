import { SURNAME_LEVELS, type SurnameLevel } from './surname_order'

const DEFAULT_LEVEL: SurnameLevel = 3

/** What is chosen on the page of the surnames, but for the surname itself. */
export interface SurnamesChoice {
  level: SurnameLevel
  /** How many pages of the ranking are open, from 1: going back finds the same row. */
  pages: number
  /** The same for the persons of the selected surname. */
  people: number
  look: 'chart' | 'table'
}

/** The query of the address. `null` leaves a parameter out. */
export interface SurnamesQuery {
  /** How many surnames: `16`. */
  count: string | null
  pages: string | null
  people: string | null
  look: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readSurnamesAddress(query: {
  [Name in keyof SurnamesQuery]?: unknown
}): SurnamesChoice {
  return {
    level: SURNAME_LEVELS.find((level) => String(2 ** level) === query.count) ?? DEFAULT_LEVEL,
    pages: pages(query.pages),
    people: pages(query.people),
    look: query.look === 'table' ? 'table' : 'chart',
  }
}

/** Numbers only, never a surname: `?count=16&pages=2`. What is typed and selected is in `SurnamesEntry`. */
export function surnamesQuery({ level, pages, people, look }: SurnamesChoice): SurnamesQuery {
  return {
    count: level === DEFAULT_LEVEL ? null : String(2 ** level),
    pages: pages === 1 ? null : String(pages),
    people: people === 1 ? null : String(people),
    look: look === 'chart' ? null : look,
  }
}

function pages(value: unknown): number {
  return typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : 1
}
