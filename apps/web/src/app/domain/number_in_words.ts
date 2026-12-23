import type { Language } from './language'
import { numberText } from './number_text'
import type { NestedPhrase } from './phrase'
import { pluralKey } from './plural_key'

/** Up to here a number is easier to read in figures. */
export const LARGEST_IN_FIGURES = 1_000_000n
/** Beyond this power of a thousand nobody has a feeling for the names: 10^27. */
const LAST_POWER = 9

/**
 * "1,284", or a text such as "más de 8 millones" for a number nobody would
 * read digit by digit. Rounded down, so "more than" is always true.
 */
export function numberInWords(value: number | bigint, language: Language): string | NestedPhrase {
  const whole = BigInt(value)
  if (whole <= LARGEST_IN_FIGURES) return numberText(value, language)
  const less = whole - 1n
  let power = 2
  while (power < LAST_POWER && less >= 1000n ** BigInt(power + 1)) power++
  // The last name stands for everything above it.
  const count = power === LAST_POWER ? 1 : Number(less / 1000n ** BigInt(power))
  return {
    key: pluralKey(`number.moreThan.e${power * 3}`, count, language),
    params: { count: numberText(count, language) },
  }
}
