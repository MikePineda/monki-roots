import type { EstimatedYear } from '@monkiroots/shared'

export interface CountryBirths {
  /** ISO 3166-1 alpha-2, of a certain place. */
  countryCode: string
  count: number
}

/** One step of the journey: a generation, 1 for the parents. */
export interface JourneyRow {
  generation: number
  /** Ancestors the tree knows whose shortest path has this length. */
  known: number
  /** How many there could be; `null` when the number says nothing any more. */
  possible: number | null
  year: EstimatedYear | null
  /** Of the known ones, those born in a country without doubt. The rest are "place unknown". */
  located: number
  /** Most ancestors first, then by code. */
  countries: CountryBirths[]
}
