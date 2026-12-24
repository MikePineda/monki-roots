/** What the owner of a tree says of one place, for the events of some centuries. */
export interface PlaceCorrection {
  /** `Place.name`, exactly as written. */
  place: string
  /** `Place.standardName`, exactly; `null` when the place has none. */
  standard: string | null
  /** Of `correctionCentury`. Only `all` reaches an event without a year. */
  centuries: readonly number[] | 'all'
  /** ISO 3166-1 alpha-2, in capitals; `null` when the placement cannot be believed. */
  country: string | null
}
