import type { Language } from './language'

/** Shades of the century ramp, oldest first: 15th and before, then one each up to the 20th and 21st. */
export type CenturyStep = 1 | 2 | 3 | 4 | 5 | 6

/** Signed like the years: 1712 is 18, 50 BCE is -1. There is no century 0. */
export function centuryOf(year: number): number {
  return Math.sign(year) * Math.ceil(Math.abs(year) / 100)
}

export function centuryStep(century: number): CenturyStep {
  return Math.min(6, Math.max(1, century - 14)) as CenturyStep
}

/** "XVIII", "I a. C."; "18th", "1st BCE". The era may go to a second line, never apart. */
export function centuryText(century: number, language: Language): string {
  const count = Math.abs(century)
  const text = language === 'es' ? roman(count) : ordinal(count)
  if (century > 0) return text
  return `${text} ${language === 'es' ? 'a.\u00a0C.' : 'BCE'}`
}

const NUMERALS: [number, string][] = [
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
]

function roman(value: number): string {
  let left = value
  let text = ''
  for (const [worth, numeral] of NUMERALS) {
    for (; left >= worth; left -= worth) text += numeral
  }
  return text
}

const SUFFIXES: Record<string, string> = { one: 'st', two: 'nd', few: 'rd' }

function ordinal(value: number): string {
  const rule = new Intl.PluralRules('en', { type: 'ordinal' }).select(value)
  return `${value}${SUFFIXES[rule] ?? 'th'}`
}
