import { isCalendarYear, isSourceCount } from '@monkiroots/shared'
import { isImportedPersonId } from '#domain/tree_import/imported_person_id'
import { asRecord } from '#domain/tree_import/untrusted_value'

type Check = (value: unknown) => boolean

const isString: Check = (value) => typeof value === 'string'
const isYearOrNull: Check = (value) => value === null || isCalendarYear(value)
const isDegrees: Check = (value) => value === null || Number.isFinite(value)
const isSourceCountOrNull: Check = (value) => value === null || isSourceCount(value)

function isWithin(value: unknown, from: number, before: number): boolean {
  return Number.isInteger(value) && (value as number) >= from && (value as number) < before
}

/**
 * Whether a value has every column of a `TreeSnapshot`, of equal length and
 * with references that lead somewhere. `decodeSnapshot` trusts all of that.
 * Whoever it names has an id that an export document could have given them.
 */
export function isTreePackShape(value: unknown): boolean {
  const pack = asRecord(value)
  if (pack === null) return false
  const { strings } = pack
  if (![pack.treeName, pack.generatedAt].every(isString)) return false
  if (!isImportedPersonId(pack.rootPersonId)) return false
  if (!Array.isArray(strings) || !strings.every(isString)) return false

  const isText: Check = (ref) => isWithin(ref, 0, strings.length)
  const isTextOrNull: Check = (ref) => isWithin(ref, -1, strings.length)
  const isCode =
    (count: number): Check =>
    (code) =>
      isWithin(code, 0, count)

  const persons = asRecord(pack.persons)
  const personCount = lengthOf(persons?.id)
  // Somebody without a row is named by a text, which is their id.
  const isPerson: Check = (ref) =>
    isWithin(ref, 0, personCount) ||
    (isWithin(ref, -strings.length, 0) && isImportedPersonId(strings[-1 - (ref as number)]))
  const hasEvents = (events: unknown, owners: number) =>
    hasColumns(events, lengthOf(asRecord(events)?.row), {
      row: (row) => isWithin(row, 0, owners),
      year: isYearOrNull,
      formal: isTextOrNull,
      original: isTextOrNull,
      place: isTextOrNull,
    })

  // Packs made before these columns have none of them.
  const texts = [persons?.titles, persons?.occupations, persons?.otherNames]
  const hasTexts = (column: unknown) =>
    hasColumns(column, lengthOf(asRecord(column)?.row), {
      row: (row) => isWithin(row, 0, personCount),
      text: isText,
    })

  const places = asRecord(pack.places)
  const placeCount = lengthOf(places?.id)
  // The same goes for these.
  const isOlder = [places?.precision, places?.approximate, places?.standardName].every(
    (column) => column === undefined
  )
  const couples = asRecord(pack.couples)
  const coupleCount = lengthOf(couples?.person1)
  return (
    hasColumns(persons, personCount, {
      id: isImportedPersonId,
      givenName: isText,
      surname: isText,
      displayName: (name) => name === null || isString(name),
      gender: isCode(3),
      living: isCode(2),
      sourceCount: isSourceCountOrNull,
    }) &&
    hasEvents(persons?.birth, personCount) &&
    hasEvents(persons?.death, personCount) &&
    (texts.every((column) => column === undefined) || texts.every(hasTexts)) &&
    hasColumns(pack.links, lengthOf(asRecord(pack.links)?.child), {
      child: isPerson,
      parent: isPerson,
      role: isCode(3),
      lineage: isCode(4),
      preferred: isCode(2),
    }) &&
    hasColumns(couples, coupleCount, { person1: isPerson, person2: isPerson }) &&
    hasEvents(couples?.marriage, coupleCount) &&
    hasColumns(places, placeCount, {
      id: isString,
      name: isString,
      lat: isDegrees,
      lng: isDegrees,
      countryCode: isTextOrNull,
      ...(!isOlder && { precision: isCode(5), approximate: isCode(2), standardName: isTextOrNull }),
    })
  )
}

function lengthOf(column: unknown): number {
  return Array.isArray(column) ? column.length : 0
}

function hasColumns(value: unknown, length: number, checks: Record<string, Check>): boolean {
  const table = asRecord(value)
  return Object.entries(checks).every(([name, check]) => {
    const column = table?.[name]
    return Array.isArray(column) && column.length === length && column.every(check)
  })
}
