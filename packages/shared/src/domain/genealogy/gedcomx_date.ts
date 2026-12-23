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

/** `+1836`, `-0050`, `+1836-04`, `+1836-04-03`, with an optional time that is ignored. */
const DATE_POINT = /^([+-])(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T[\d:.+\-Z]+)?)?)?$/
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

function parseDatePoint(text: string): DatePoint | null {
  const match = DATE_POINT.exec(text)
  if (match === null) return null
  const year = Number(match[2]) * (match[1] === '-' ? -1 : 1)
  const month = match[3] === undefined ? null : Number(match[3])
  const day = match[4] === undefined ? null : Number(match[4])
  if (year === 0) return null
  if (month !== null && (month < 1 || month > 12)) return null
  if (day !== null && (day < 1 || day > DAYS_IN_MONTH[month! - 1])) return null
  return { year, month, day }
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
