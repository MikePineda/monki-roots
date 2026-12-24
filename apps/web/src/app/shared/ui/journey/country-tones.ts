/**
 * The colour of a country among those of a journey: the five with the most ancestors, the
 * others together, and whoever has no known country. The name is always next to it.
 */
export type CountryTone = 1 | 2 | 3 | 4 | 5 | 'other' | 'unknown'

/** Of a band or a sample. Nobody's country is hatched, so it has no fill here. */
export const COUNTRY_FILLS: Record<Exclude<CountryTone, 'unknown'>, string> = {
  1: 'fill-country-1',
  2: 'fill-country-2',
  3: 'fill-country-3',
  4: 'fill-country-4',
  5: 'fill-country-5',
  other: 'fill-ink-3',
}
/** The same for a dot, which is a line without length. */
export const COUNTRY_DOTS: Record<Exclude<CountryTone, 'unknown'>, string> = {
  1: 'stroke-country-1',
  2: 'stroke-country-2',
  3: 'stroke-country-3',
  4: 'stroke-country-4',
  5: 'stroke-country-5',
  other: 'stroke-ink-3',
}
