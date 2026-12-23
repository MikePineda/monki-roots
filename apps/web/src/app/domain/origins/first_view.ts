import type { CountryCount } from '@monkiroots/shared'
import { bornIn, bornInAll } from './origin_counts'

/**
 * The countries with the most births, largest first, until nine in ten births are in
 * them. A long tail of countries with a handful each would make any map a whole world.
 */
export function nineInTenBirths(countries: readonly CountryCount[]): string[] {
  const total = bornInAll(countries)
  const codes: string[] = []
  let covered = 0
  for (const country of [...countries].sort((a, b) => bornIn(b) - bornIn(a))) {
    if (covered * 10 >= total * 9) break
    codes.push(country.countryCode)
    covered += bornIn(country)
  }
  return codes
}
