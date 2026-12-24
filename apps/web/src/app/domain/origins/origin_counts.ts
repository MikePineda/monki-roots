import type { CountryCount, CountryOrigins, Migration } from '@monkiroots/shared'

/** Where the ancestors born in some stretch of time were born. */
export interface OriginsPeriod {
  /** Signed; `null` for all of them, also those without a year. */
  century: number | null
  /** Most ancestors first. */
  countries: CountryOrigins[]
  /** From the country of a parent to the one of their child, born in that time. Most first. */
  moves: Migration[]
  /** Ancestors of that time whose birth names no country we can tell. */
  unknown: number
  /** Places among theirs that are larger than a country, or shared by several. */
  tooBroadPlaces: number
}

export interface OriginsSummary {
  whole: OriginsPeriod
  /** From the first century with a birth in some country to the last one, none skipped. */
  centuries: OriginsPeriod[]
  /** Ancestors with a country and no year of birth: they are in `whole` only. */
  undated: number
  /** Ancestors without a country whose place of birth somebody did write. */
  unplaced: number
  /** Where the viewer was born, when the tree tells it for certain. They are in no count. */
  viewerCountry: string | null
}

/** Everybody born in a country, doubtful places included. */
export function bornIn({ certain, approximate }: CountryCount): number {
  return certain + approximate
}

export function bornInAll(countries: readonly CountryCount[]): number {
  return countries.reduce((sum, country) => sum + bornIn(country), 0)
}

/** No birth is sure to have been there. */
export function isGuess({ certain }: CountryCount): boolean {
  return certain === 0
}
