import type { JourneyRow } from './journey_row'

/** The five largest countries of the journey have a colour each; the others share one. */
export const COLOURED_COUNTRIES = 5

export type CountryTone = 1 | 2 | 3 | 4 | 5 | 'other'

/** By its place among the countries of the whole journey, so no filter repaints it. */
export function countryTone(countryCodes: readonly string[], code: string): CountryTone {
  const at = countryCodes.indexOf(code)
  return at >= 0 && at < COLOURED_COUNTRIES ? ((at + 1) as CountryTone) : 'other'
}

/** The ancestors of a row in each band of the river, always in one order. */
export function riverBands(
  { countries, known, located }: Pick<JourneyRow, 'countries' | 'known' | 'located'>,
  countryCodes: readonly string[]
): { tone: CountryTone | 'unknown'; count: number }[] {
  const counts = new Map<CountryTone, number>()
  for (const { countryCode, count } of countries) {
    const tone = countryTone(countryCodes, countryCode)
    counts.set(tone, (counts.get(tone) ?? 0) + count)
  }
  return [
    ...([1, 2, 3, 4, 5, 'other'] as const).map((tone) => ({ tone, count: counts.get(tone) ?? 0 })),
    { tone: 'unknown' as const, count: known - located },
  ].filter(({ count }) => count > 0)
}
