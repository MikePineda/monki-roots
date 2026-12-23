/** One end of a date: as precise as it was written. */
export interface DatePoint {
  /** Signed: 50 BCE is -50. */
  year: number
  month: number | null
  day: number | null
}

export interface GedcomxDate {
  /** For a range, the year it starts, or the year it ends when the start is open. */
  year: number
  /** Always `null` for a range. */
  month: number | null
  day: number | null
  approximate: boolean
  range: { from: DatePoint | null; to: DatePoint | null } | null
}

const TIME = /^T[\d:.+\-Z]+$/
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Reads a GEDCOM X formal date; `null` for anything else. */
export function parseGedcomxDate(formal: string): GedcomxDate | null {
  const text = formal.trim()
  const approximate = text.startsWith('A')
  const ends = (approximate ? text.slice(1) : text).split('/')

  if (ends.length === 1) {
    const point = parseDatePoint(ends[0])
    return point && { ...point, approximate, range: null }
  }
  if (ends.length !== 2) return null

  const [from, to] = ends.map(parseDatePoint)
  // An end may be absent, but not unreadable.
  if ((from === null && ends[0] !== '') || (to === null && ends[1] !== '')) return null
  const start = from ?? to
  if (start === null) return null
  if (from !== null && to !== null && isAfter(from, to)) return null
  return { year: start.year, month: null, day: null, approximate, range: { from, to } }
}

/**
 * Reads one date, without "about", range or spaces around: `+1836`, `-0050`,
 * `+1836-04`, `+1836-04-03`, with an optional time that is ignored. `null` for
 * anything else. A tree has a hundred thousand of them, so no pattern is matched.
 */
export function parseDatePoint(text: string): DatePoint | null {
  const { length } = text
  const isBeforeChrist = text.startsWith('-')
  if (!isBeforeChrist && !text.startsWith('+')) return null
  const year = digitsAt(text, 1, 4)
  if (year === null || year === 0) return null
  const signed = isBeforeChrist ? -year : year
  if (length === 5) return { year: signed, month: null, day: null }

  const month = text[5] === '-' ? digitsAt(text, 6, 2) : null
  if (month === null || month < 1 || month > 12) return null
  if (length === 8) return { year: signed, month, day: null }

  const day = text[8] === '-' ? digitsAt(text, 9, 2) : null
  if (day === null || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null
  return length === 11 || TIME.test(text.slice(11)) ? { year: signed, month, day } : null
}

/** The number that exactly those characters write; `null` when one is no digit or is missing. */
function digitsAt(text: string, start: number, count: number): number | null {
  let number = 0
  for (let at = start; at < start + count; at++) {
    const digit = text.charCodeAt(at) - 48
    // Also when the text ends before, which gives `NaN`.
    if (!(digit >= 0 && digit <= 9)) return null
    number = number * 10 + digit
  }
  return number
}

function isAfter(a: DatePoint, b: DatePoint): boolean {
  if (a.year !== b.year) return a.year > b.year
  if (a.month === null || b.month === null) return false
  if (a.month !== b.month) return a.month > b.month
  return a.day !== null && b.day !== null && a.day > b.day
}

// Letters and digits around a match are ruled out by hand: `\b` does not know accents.
const BEFORE_CHRIST = String.raw`(?:b\.?\s?c\.?(?:\s?e\.?)?|a\.?\s?(?:de\s)?c\.?|(?:before|antes\sde)\s(?:christ|cristo))`
const AFTER_CHRIST = String.raw`(?:a\.?\s?d\.?|c\.?\s?e\.?|d\.?\s?(?:de\s)?c\.?|(?:after|despu[eé]s\sde)\s(?:christ|cristo))`
const YEAR_THEN_ERA = new RegExp(
  String.raw`(?<![\p{L}\d])(\d{1,4})\s*(?:(${BEFORE_CHRIST})|${AFTER_CHRIST})(?![\p{L}\d])`,
  'iu'
)
const ERA_THEN_YEAR = /(?<![\p{L}\d])(?:(bc)|ad)\s*(\d{1,4})(?!\d)/iu
const FOUR_DIGITS = /(?<!\d)[12]\d{3}(?!\d)/
const THREE_DIGITS = /(?<!\d)0?[1-9]\d{2}(?!\d)/

/**
 * Finds the year in a date somebody typed: "abt 1650", "12 Mar 1750",
 * "ca. 50 BC", "50 a. C.". Without an era it needs three digits at least, so
 * that a day is not taken for a year. `null` when there is none.
 */
export function yearFromText(text: string): number | null {
  const yearFirst = YEAR_THEN_ERA.exec(text)
  if (yearFirst !== null) return signedYear(yearFirst[1], yearFirst[2] !== undefined)
  const eraFirst = ERA_THEN_YEAR.exec(text)
  if (eraFirst !== null) return signedYear(eraFirst[2], eraFirst[1] !== undefined)
  const plain = FOUR_DIGITS.exec(text) ?? THREE_DIGITS.exec(text)
  return plain === null ? null : Number(plain[0])
}

function signedYear(digits: string, beforeChrist: boolean): number | null {
  const year = Number(digits)
  if (year === 0) return null
  return beforeChrist ? -year : year
}

/** The year of an imported date: from the formal value, else from the original text. */
export function resolveYear(formal: string | null, original: string | null): number | null {
  const parsed = formal === null ? null : parseGedcomxDate(formal)
  return parsed?.year ?? (original === null ? null : yearFromText(original))
}
