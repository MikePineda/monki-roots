import { COUNTRY_CODES } from '@monkiroots/shared'
import {
  FIRST_CORRECTION_CENTURY,
  LAST_CORRECTION_CENTURY,
} from '#domain/place_corrections/correction_century'
import {
  refusedCorrection,
  refusedCorrections,
} from '#domain/place_corrections/corrections_refusal'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { placeKey } from '#domain/place_corrections/place_key'
import { asRecord } from '#domain/tree_import/untrusted_value'

export const CORRECTIONS_VERSION = 1
export const MAX_CORRECTIONS = 20_000

const FILE_KEYS = ['version', 'corrections']
const CORRECTION_KEYS = ['place', 'standard', 'centuries', 'country']
const COUNTRIES: ReadonlySet<unknown> = new Set(COUNTRY_CODES)

/** Reads the parsed file of the owner, all or nothing. */
export function parsePlaceCorrections(file: unknown): PlaceCorrection[] {
  const record = asRecord(file)
  if (record === null) throw refusedCorrections('it is not an object')
  if (record.version !== CORRECTIONS_VERSION) {
    throw refusedCorrections(`"version" is not ${CORRECTIONS_VERSION}`)
  }
  if (!hasExactly(record, FILE_KEYS)) {
    throw refusedCorrections('it has "version" and "corrections", and nothing else')
  }
  const { corrections: entries } = record
  if (!Array.isArray(entries)) throw refusedCorrections('"corrections" is not a list')
  if (entries.length > MAX_CORRECTIONS) {
    throw refusedCorrections(`it has more than ${MAX_CORRECTIONS} corrections`)
  }
  const corrections = entries.map((entry, at) => parseCorrection(entry, at + 1))
  refuseOverlaps(corrections)
  return corrections
}

function parseCorrection(entry: unknown, number: number): PlaceCorrection {
  const record = asRecord(entry)
  if (record === null) throw refusedCorrection(number, 'it is not an object')
  if (!hasExactly(record, CORRECTION_KEYS)) {
    throw refusedCorrection(
      number,
      'it has "place", "standard", "centuries" and "country", and nothing else'
    )
  }
  const { place, standard, centuries, country } = record
  if (!isText(place)) throw refusedCorrection(number, '"place" is not a text')
  if (standard !== null && !isText(standard)) {
    throw refusedCorrection(number, '"standard" is neither a text nor null')
  }
  for (const [key, text] of Object.entries({ place, standard })) {
    if (text !== null && !isWritable(text)) {
      throw refusedCorrection(number, `"${key}" has a control character or half of a character`)
    }
  }
  if (centuries !== 'all' && !isCenturies(centuries)) {
    throw refusedCorrection(
      number,
      `"centuries" is neither "all" nor a list of different whole numbers from ${FIRST_CORRECTION_CENTURY} to ${LAST_CORRECTION_CENTURY}`
    )
  }
  if (country !== null && !COUNTRIES.has(country)) {
    throw refusedCorrection(
      number,
      '"country" is neither null nor an ISO 3166-1 code of two capital letters'
    )
  }
  return { place, standard, centuries, country: country as string | null }
}

/** Two corrections of one place for one century would leave the answer to their order. */
function refuseOverlaps(corrections: readonly PlaceCorrection[]): void {
  const taken = new Map<string, Map<number | 'all', number>>()
  for (const [at, { place, standard, centuries }] of corrections.entries()) {
    const number = at + 1
    const key = placeKey(place, standard)
    const known = taken.get(key) ?? new Map<number | 'all', number>()
    taken.set(key, known)
    const clash =
      centuries === 'all'
        ? known.values().next().value
        : [known.get('all'), ...centuries.map((century) => known.get(century))].find(
            (other) => other !== undefined
          )
    if (clash !== undefined) {
      throw refusedCorrection(number, `it is of the same place and time as correction ${clash}`)
    }
    for (const century of centuries === 'all' ? (['all'] as const) : centuries) {
      known.set(century, number)
    }
  }
}

function hasExactly(record: object, keys: readonly string[]): boolean {
  const own = Object.keys(record)
  return own.length === keys.length && own.every((key) => keys.includes(key))
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * SQLite would keep half of a surrogate pair as another character, and the correction would
 * no longer be that of its place.
 */
function isWritable(text: string): boolean {
  return text.isWellFormed() && !/\p{Cc}/u.test(text)
}

function isCenturies(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every(
      (century) =>
        Number.isInteger(century) &&
        century >= FIRST_CORRECTION_CENTURY &&
        century <= LAST_CORRECTION_CENTURY
    )
  )
}
