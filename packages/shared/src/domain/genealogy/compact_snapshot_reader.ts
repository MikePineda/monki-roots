import { isCalendarYear } from './calendar_year.ts'
import {
  COMPACT_SNAPSHOT_VERSION,
  FORMAL,
  HAS_BIRTH,
  HAS_DEATH,
  ORIGINAL,
  usualName,
} from './compact_snapshot.ts'
import { GENDERS, LINEAGES, PRECISIONS, ROLES } from './snapshot_codes.ts'
import { isSourceCount } from './source_count.ts'
import type { Couple, LifeEvent, ParentLink, Person, Place, TreeData } from './tree_graph.ts'
import { UnsupportedSnapshotVersionError } from './unsupported_snapshot_version_error.ts'
import { isUtcTimestamp } from './utc_timestamp.ts'
import { WrittenDates } from './written_date.ts'

/** Shared by everybody who has none: a tree may have a hundred thousand of them. */
const NO_TEXTS: readonly string[] = Object.freeze([])
const COUNTRY_CODE = /^[A-Z]{2}$/
/** `JSON.parse` makes them ordinary properties, and nothing of ours has these names. */
const PROTOTYPE_KEYS = ['__proto__', 'constructor', 'prototype']

/**
 * Reads a `CompactSnapshot`. The value may come from anywhere, so every column,
 * length, reference, number and text is checked before it is used, and one that
 * is not exactly right is an `UnsupportedSnapshotVersionError`. What a tree means
 * is not checked: that ids are unique, the root exists or a place is on the map.
 */
export function decodeCompactSnapshot(snapshot: unknown): TreeData {
  const root = tableIn(snapshot)
  if (!isUtcTimestamp(own(root, 'generatedAt'))) throw damaged()
  const texts = new TextReader(stringsIn(root, 'strings'))
  const personTable = tableIn(own(root, 'persons'))
  const ids = stringsIn(personTable, 'id')
  const placeTable = tableIn(own(root, 'places'))
  const placeIds = listIn(placeTable, 'name').map((_, row) => String(row))
  const corrections = readCorrections(own(root, 'corrections'))
  const events = new EventReader(tableIn(own(root, 'events')), placeIds, texts, corrections)
  const persons = readPersons(personTable, ids, texts, events)

  // Everybody a link or a couple may name: those with a row, then the outsiders.
  const outsiders = stringsIn(root, 'outsiders')
  const everybody = outsiders.length === 0 ? ids : [...ids, ...outsiders]
  const couples = readCouples(tableIn(own(root, 'couples')), everybody, events)
  const parentLinks = readLinks(tableIn(own(root, 'links')), everybody)
  events.assertAllRead()
  const places = readPlaces(placeTable, placeIds, texts)
  texts.assertAllRead()
  return {
    name: textIn(root, 'treeName'),
    rootPersonId: textIn(root, 'rootPersonId'),
    persons,
    parentLinks,
    couples,
    places,
  }
}

function readPersons(
  table: Table,
  ids: readonly string[],
  texts: TextReader,
  events: EventReader
): Person[] {
  const count = ids.length
  const givenNames = texts.column(table, 'givenName', count)
  const surnames = texts.column(table, 'surname', count)
  const displayNames = readDisplayNames(table, givenNames, surnames, texts)
  const gender = codesIn(table, 'gender', count, GENDERS.length)
  const living = codesIn(table, 'living', count, 2)
  const sourceCount = numbersIn(table, 'sourceCount', count, isSourceCount)
  const titles = readTexts(tableIn(own(table, 'titles')), count, texts)
  const occupations = readTexts(tableIn(own(table, 'occupations')), count, texts)
  const otherNames = readTexts(tableIn(own(table, 'otherNames')), count, texts)
  const has = codesIn(table, 'events', count, HAS_BIRTH + HAS_DEATH + 1)
  return ids.map((id, row): Person => {
    const birth = has[row] & HAS_BIRTH ? events.next(null) : null
    return {
      id,
      givenName: givenNames[row],
      surname: surnames[row],
      displayName: displayNames[row],
      gender: GENDERS[gender[row]],
      living: living[row] === 1,
      birth,
      death: has[row] & HAS_DEATH ? events.next(birth) : null,
      sourceCount: sourceCount[row],
      titles: titles[row],
      occupations: occupations[row],
      otherNames: otherNames[row],
    }
  })
}

function readDisplayNames(
  persons: Table,
  givenNames: readonly string[],
  surnames: readonly string[],
  texts: TextReader
): string[] {
  const names = givenNames.map((givenName, row) => usualName(givenName, surnames[row]))
  const table = tableIn(own(persons, 'displayName'))
  const gap = integersIn(table, 'gap')
  const around = codesIn(table, 'around', gap.length, 2)
  const before = listIn(table, 'before', gap.length)
  const after = listIn(table, 'after', gap.length)
  let row = -1
  for (const [at, skipped] of gap.entries()) {
    row += skipped + 1
    if (skipped < 0 || row >= names.length) throw damaged()
    const [start, end] = [texts.read(before[at]), texts.read(after[at])]
    names[row] = around[at] === 1 ? start + names[row] + end : start
  }
  return names
}

function readTexts(table: Table, count: number, texts: TextReader): (readonly string[])[] {
  const gap = integersIn(table, 'gap')
  const refs = listIn(table, 'text', gap.length)
  const lists = new Array<readonly string[]>(count).fill(NO_TEXTS)
  let row = 0
  let current: string[] | null = null
  for (const [at, rows] of gap.entries()) {
    row += rows
    if (rows < 0 || row >= count) throw damaged()
    if (current === null || rows > 0) lists[row] = current = []
    current.push(texts.read(refs[at]))
  }
  return lists
}

function readLinks(table: Table, everybody: readonly string[]): ParentLink[] {
  const child = integersIn(table, 'child')
  const parent = integersIn(table, 'parent', child.length)
  const kind = codesIn(table, 'kind', child.length, ROLES.length * LINEAGES.length * 2)
  let childRow = 0
  let parentRow = 0
  return child.map((_, at) => {
    childRow += child[at]
    parentRow += parent[at]
    const roleAndLineage = kind[at] >> 1
    return {
      childId: itemAt(everybody, childRow),
      parentId: itemAt(everybody, parentRow),
      role: ROLES[roleAndLineage % ROLES.length],
      lineage: LINEAGES[Math.floor(roleAndLineage / ROLES.length)],
      preferred: (kind[at] & 1) === 0,
    }
  })
}

function readCouples(table: Table, everybody: readonly string[], events: EventReader): Couple[] {
  const person1 = integersIn(table, 'person1')
  const person2 = integersIn(table, 'person2', person1.length)
  const married = codesIn(table, 'married', person1.length, 2)
  return person1.map((row, at) => ({
    person1Id: itemAt(everybody, row),
    person2Id: itemAt(everybody, person2[at]),
    marriage: married[at] === 1 ? events.next(null) : null,
  }))
}

function readPlaces(table: Table, ids: readonly string[], texts: TextReader): Place[] {
  const count = ids.length
  const names = listIn(table, 'name', count)
  const standardNames = listIn(table, 'standardName', count)
  const lat = numbersIn(table, 'lat', count, isFiniteNumber)
  const lng = numbersIn(table, 'lng', count, isFiniteNumber)
  const countryCodes = listIn(table, 'countryCode', count)
  const precision = codesIn(table, 'precision', count, PRECISIONS.length)
  const approximate = codesIn(table, 'approximate', count, 2)
  const places = ids.map((id, row): Place => {
    const name = texts.read(names[row])
    return {
      id,
      name,
      standardName: standardNames[row] === -2 ? name : texts.readOrNull(standardNames[row]),
      lat: lat[row],
      lng: lng[row],
      countryCode: null,
      precision: PRECISIONS[precision[row]],
      approximate: approximate[row] === 1,
    }
  })
  // After every name: that is the order of the texts.
  for (const [row, place] of places.entries()) {
    place.countryCode = texts.readOrNull(countryCodes[row])
  }
  return places
}

/** The corrected country of some events, by the position of the event. */
function readCorrections(value: unknown): ReadonlyMap<number, string | null> {
  const corrections = new Map<number, string | null>()
  if (value === undefined) return corrections
  const table = tableIn(value)
  const gap = integersIn(table, 'gap')
  const country = integersIn(table, 'country', gap.length)
  const countries = stringsIn(table, 'countries')
  if (new Set(countries).size !== countries.length) throw damaged()
  let named = 0
  let event = -1
  for (const [at, skipped] of gap.entries()) {
    event += skipped + 1
    if (skipped < 0 || country[at] < -1 || country[at] > named) throw damaged()
    if (country[at] === named) named++
    const code = country[at] === -1 ? null : itemAt(countries, country[at])
    if (code !== null && !COUNTRY_CODE.test(code)) throw damaged()
    corrections.set(event, code)
  }
  if (named !== countries.length) throw damaged()
  return corrections
}

/** Gives the texts in the order in which the columns name them. */
class TextReader {
  readonly #strings: readonly string[]
  #next = 0

  constructor(strings: readonly string[]) {
    this.#strings = strings
  }

  read(ref: unknown): string {
    if (ref === 0) return itemAt(this.#strings, this.#next++)
    // A text that nobody has named yet cannot be named by its position.
    if (!isInteger(ref) || ref < 1 || ref > this.#next) throw damaged()
    return this.#strings[ref - 1]
  }

  readOrNull(ref: unknown): string | null {
    return ref === -1 ? null : this.read(ref)
  }

  column(table: Table, name: string, length: number): string[] {
    return listIn(table, name, length).map((ref) => this.read(ref))
  }

  assertAllRead(): void {
    if (this.#next !== this.#strings.length) throw damaged()
  }
}

/** Gives the events in their order. */
class EventReader {
  readonly #placeIds: readonly string[]
  readonly #texts: TextReader
  readonly #corrections: ReadonlyMap<number, string | null>
  readonly #dates = new WrittenDates()
  readonly #years: readonly (number | null)[]
  readonly #months: readonly number[]
  readonly #days: readonly number[]
  readonly #formal: readonly number[]
  readonly #original: readonly number[]
  readonly #places: readonly number[]
  readonly #dateTexts: readonly unknown[]
  #at = 0
  #corrected = 0
  #textAt = 0
  #lastYear = 0
  #nextPlace = 0

  constructor(
    table: Table,
    placeIds: readonly string[],
    texts: TextReader,
    corrections: ReadonlyMap<number, string | null>
  ) {
    this.#placeIds = placeIds
    this.#texts = texts
    this.#corrections = corrections
    const count = listIn(table, 'year').length
    this.#years = numbersIn(table, 'year', count, isInteger)
    this.#months = codesIn(table, 'month', count, 13)
    this.#days = codesIn(table, 'day', count, 32)
    this.#formal = codesIn(table, 'formal', count, FORMAL.text + 1)
    this.#original = codesIn(table, 'original', count, Infinity)
    this.#places = integersIn(table, 'place', count)
    this.#dateTexts = listIn(table, 'text')
  }

  /** `birth` is that of the same person when the event is a death. */
  next(birth: LifeEvent | null): LifeEvent {
    const at = this.#at++
    if (at >= this.#years.length) throw damaged()
    const difference = this.#years[at]
    const year = difference === null ? null : difference + (birth?.year ?? this.#lastYear)
    // The sum, not only what is added: differences that are right may leave the calendar.
    if (year !== null && !isCalendarYear(year)) throw damaged()
    if (birth === null && year !== null) this.#lastYear = year
    const month = this.#months[at] || null
    const day = this.#days[at] || null
    if ((month !== null && year === null) || (day !== null && month === null)) throw damaged()
    const event: LifeEvent = {
      year,
      formal: this.#formalOf(this.#formal[at], year, month, day),
      original: this.#originalOf(this.#original[at], year, month, day),
      placeId: this.#placeOf(this.#places[at]),
    }
    const correctedCountry = this.#corrections.get(at)
    if (correctedCountry === undefined) return event
    // There is nothing to correct in an event without a place.
    if (event.placeId === null) throw damaged()
    this.#corrected++
    return { ...event, correctedCountry }
  }

  assertAllRead(): void {
    if (this.#at !== this.#years.length || this.#textAt !== this.#dateTexts.length) throw damaged()
    if (this.#corrected !== this.#corrections.size) throw damaged()
  }

  #formalOf(
    code: number,
    year: number | null,
    month: number | null,
    day: number | null
  ): string | null {
    if (code === FORMAL.none) return null
    if (code === FORMAL.text) return this.#nextText()
    const isAbout = code === FORMAL.about
    const formal = year === null ? null : this.#dates.formal(year, month, day, isAbout)
    if (formal === null) throw damaged()
    return formal
  }

  #originalOf(
    code: number,
    year: number | null,
    month: number | null,
    day: number | null
  ): string | null {
    if (code === ORIGINAL.none) return null
    if (code === ORIGINAL.text) return this.#nextText()
    const style = code - ORIGINAL.style
    const original = year === null ? null : this.#dates.written(style, year, month, day)
    if (original === null) throw damaged()
    return original
  }

  #nextText(): string {
    return this.#texts.read(this.#dateTexts[this.#textAt++])
  }

  #placeOf(code: number): string | null {
    if (code === 0) return null
    const row = this.#nextPlace - (code < 0 ? code : code - 1)
    this.#nextPlace = Math.max(this.#nextPlace, row + 1)
    return itemAt(this.#placeIds, row)
  }
}

type Table = Readonly<Record<string, unknown>>

/** The error says the version, never what is wrong nor where: it could quote the tree. */
function damaged(): UnsupportedSnapshotVersionError {
  return new UnsupportedSnapshotVersionError(COMPACT_SNAPSHOT_VERSION)
}

function tableIn(value: unknown): Table {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw damaged()
  if (PROTOTYPE_KEYS.some((key) => Object.hasOwn(value, key))) throw damaged()
  return value as Table
}

function own(table: Table, name: string): unknown {
  return Object.hasOwn(table, name) ? table[name] : undefined
}

function textIn(table: Table, name: string): string {
  const value = own(table, name)
  if (typeof value !== 'string') throw damaged()
  return value
}

function listIn(table: Table, name: string, length?: number): readonly unknown[] {
  const list = own(table, name)
  if (!Array.isArray(list) || (length !== undefined && list.length !== length)) throw damaged()
  // `map` skips a hole, and an index may give what only the prototype has.
  for (let at = 0; at < list.length; at++) if (!Object.hasOwn(list, at)) throw damaged()
  return list
}

function stringsIn(table: Table, name: string): readonly string[] {
  const list = listIn(table, name)
  for (const value of list) if (typeof value !== 'string') throw damaged()
  return list as readonly string[]
}

function integersIn(table: Table, name: string, length?: number): readonly number[] {
  const list = listIn(table, name, length)
  for (const value of list) if (!isInteger(value)) throw damaged()
  return list as readonly number[]
}

/** Whole numbers from 0 up to, not including, `end`. */
function codesIn(table: Table, name: string, length: number, end: number): readonly number[] {
  const list = listIn(table, name, length)
  for (const code of list) if (!isInteger(code) || code < 0 || code >= end) throw damaged()
  return list as readonly number[]
}

function numbersIn(
  table: Table,
  name: string,
  length: number,
  isRight: (value: unknown) => boolean
): readonly (number | null)[] {
  const list = listIn(table, name, length)
  for (const value of list) if (value !== null && !isRight(value)) throw damaged()
  return list as readonly (number | null)[]
}

function itemAt<T>(items: readonly T[], row: number): T {
  if (row < 0 || row >= items.length) throw damaged()
  return items[row]
}

function isInteger(value: unknown): value is number {
  return Number.isSafeInteger(value)
}

function isFiniteNumber(value: unknown): boolean {
  return Number.isFinite(value)
}
