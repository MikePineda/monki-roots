import {
  COMPACT_SNAPSHOT_VERSION,
  FORMAL,
  HAS_BIRTH,
  HAS_DEATH,
  ORIGINAL,
  usualName,
} from './compact_snapshot.ts'
import type {
  CompactCorrections,
  CompactEvents,
  CompactSnapshot,
  CompactTexts,
  TextRef,
} from './compact_snapshot.ts'
import { parseGedcomxDate } from './gedcomx_date.ts'
import type { DatePoint } from './gedcomx_date.ts'
import { GENDERS, LINEAGES, PRECISIONS, ROLES } from './snapshot_codes.ts'
import type { LifeEvent, ParentLink, Person, Place, TreeData } from './tree_graph.ts'
import { WrittenDates } from './written_date.ts'

/**
 * Encodes the tree as it is, in version 2: apply `redactLiving` first. The ids
 * of the places stay behind, and so does the reference of an event to a place
 * the tree does not have. The same tree always gives the same snapshot.
 *
 * The texts are collected in the order in which `decodeCompactSnapshot` reads them.
 */
export function encodeCompactSnapshot(tree: TreeData, generatedAt: string): CompactSnapshot {
  const { persons, parentLinks, couples, places } = tree
  const texts = new TextCollector()
  const rows = new PersonRows(persons)
  const personColumns = encodePersons(persons, texts)
  const events = new EventWriter(places, texts)
  for (const { birth, death } of persons) {
    if (birth !== null) events.add(birth, null)
    if (death !== null) events.add(death, birth)
  }
  for (const { marriage } of couples) if (marriage !== null) events.add(marriage, null)

  const links = {
    child: differences(parentLinks.map(({ childId }) => rows.of(childId))),
    parent: differences(parentLinks.map(({ parentId }) => rows.of(parentId))),
    kind: parentLinks.map(linkKind),
  }
  const coupleColumns = {
    person1: couples.map(({ person1Id }) => rows.of(person1Id)),
    person2: couples.map(({ person2Id }) => rows.of(person2Id)),
    married: couples.map(({ marriage }) => (marriage === null ? 0 : 1)),
  }
  const placeColumns = encodePlaces(places, texts)
  return {
    v: COMPACT_SNAPSHOT_VERSION,
    treeName: tree.name,
    rootPersonId: tree.rootPersonId,
    generatedAt,
    strings: texts.values,
    persons: personColumns,
    outsiders: rows.outsiders,
    links,
    couples: coupleColumns,
    events: events.columns,
    places: placeColumns,
    ...(events.corrections.gap.length > 0 && { corrections: events.corrections }),
  }
}

function encodePersons(persons: readonly Person[], texts: TextCollector) {
  return {
    id: persons.map(({ id }) => id),
    givenName: persons.map(({ givenName }) => texts.ref(givenName)),
    surname: persons.map(({ surname }) => texts.ref(surname)),
    displayName: encodeDisplayNames(persons, texts),
    gender: persons.map(({ gender }) => GENDERS.indexOf(gender)),
    living: persons.map(({ living }) => (living ? 1 : 0)),
    sourceCount: persons.map(({ sourceCount }) => sourceCount),
    titles: encodeTexts(
      persons.map(({ titles }) => titles),
      texts
    ),
    occupations: encodeTexts(
      persons.map(({ occupations }) => occupations),
      texts
    ),
    otherNames: encodeTexts(
      persons.map(({ otherNames }) => otherNames),
      texts
    ),
    events: persons.map(
      ({ birth, death }) => (birth === null ? 0 : HAS_BIRTH) + (death === null ? 0 : HAS_DEATH)
    ),
  } satisfies CompactSnapshot['persons']
}

function encodeDisplayNames(persons: readonly Person[], texts: TextCollector) {
  const columns: CompactSnapshot['persons']['displayName'] = {
    gap: [],
    around: [],
    before: [],
    after: [],
  }
  let next = 0
  for (const [row, { givenName, surname, displayName }] of persons.entries()) {
    const usual = usualName(givenName, surname)
    if (displayName === usual) continue
    columns.gap.push(row - next)
    next = row + 1
    const at = usual === '' ? -1 : displayName.indexOf(usual)
    columns.around.push(at === -1 ? 0 : 1)
    columns.before.push(texts.ref(at === -1 ? displayName : displayName.slice(0, at)))
    columns.after.push(texts.ref(at === -1 ? '' : displayName.slice(at + usual.length)))
  }
  return columns
}

function encodeTexts(
  lists: readonly (readonly string[] | undefined)[],
  texts: TextCollector
): CompactTexts {
  const columns: CompactTexts = { gap: [], text: [] }
  let last = 0
  for (const [row, list] of lists.entries()) {
    for (const text of list ?? []) {
      columns.gap.push(row - last)
      columns.text.push(texts.ref(text))
      last = row
    }
  }
  return columns
}

function encodePlaces(places: readonly Place[], texts: TextCollector): CompactSnapshot['places'] {
  const name: TextRef[] = []
  const standardName: TextRef[] = []
  // Side by side, because the two are often alike.
  for (const place of places) {
    name.push(texts.ref(place.name))
    if (place.standardName === null) standardName.push(-1)
    else standardName.push(place.standardName === place.name ? -2 : texts.ref(place.standardName))
  }
  return {
    name,
    standardName,
    lat: places.map(({ lat }) => lat),
    lng: places.map(({ lng }) => lng),
    countryCode: places.map(({ countryCode }) =>
      countryCode === null ? -1 : texts.ref(countryCode)
    ),
    precision: places.map(({ precision }) => PRECISIONS.indexOf(precision)),
    approximate: places.map(({ approximate }) => (approximate ? 1 : 0)),
  }
}

function linkKind({ role, lineage, preferred }: ParentLink): number {
  const lineageAndRole = LINEAGES.indexOf(lineage) * ROLES.length + ROLES.indexOf(role)
  return lineageAndRole * 2 + (preferred ? 0 : 1)
}

function differences(values: readonly number[]): number[] {
  return values.map((value, at) => (at === 0 ? value : value - values[at - 1]))
}

class TextCollector {
  readonly values: string[] = []
  readonly #refs = new Map<string, TextRef>()

  ref(text: string): TextRef {
    const known = this.#refs.get(text)
    if (known !== undefined) return known
    this.#refs.set(text, this.values.push(text))
    return 0
  }
}

class PersonRows {
  readonly outsiders: string[] = []
  readonly #rows = new Map<string, number>()
  readonly #firstOutsider: number

  constructor(persons: readonly Person[]) {
    for (const [row, { id }] of persons.entries()) this.#rows.set(id, row)
    this.#firstOutsider = persons.length
  }

  of(id: string): number {
    let row = this.#rows.get(id)
    if (row === undefined) {
      row = this.#firstOutsider + this.outsiders.push(id) - 1
      this.#rows.set(id, row)
    }
    return row
  }
}

class EventWriter {
  readonly columns: CompactEvents = {
    year: [],
    month: [],
    day: [],
    formal: [],
    original: [],
    text: [],
    place: [],
  }
  readonly corrections: CompactCorrections = { gap: [], country: [], countries: [] }
  readonly #dates = new WrittenDates()
  readonly #texts: TextCollector
  readonly #placeRows: ReadonlyMap<string, number>
  #lastYear = 0
  #nextPlace = 0
  #nextCorrected = 0

  constructor(places: readonly Place[], texts: TextCollector) {
    this.#texts = texts
    this.#placeRows = new Map(places.map(({ id }, row) => [id, row]))
  }

  /** `birth` is that of the same person when the event is a death. */
  add(event: LifeEvent, birth: LifeEvent | null): void {
    const { year } = event
    const { columns } = this
    columns.year.push(year === null ? null : year - (birth?.year ?? this.#lastYear))
    if (birth === null && year !== null) this.#lastYear = year
    this.#addDate(event)
    const place = this.#place(event.placeId)
    columns.place.push(place)
    if (place !== 0) this.#addCorrection(event)
  }

  #addCorrection({ correctedCountry }: LifeEvent): void {
    if (correctedCountry === undefined) return
    const { gap, country, countries } = this.corrections
    const row = this.columns.place.length - 1
    gap.push(row - this.#nextCorrected)
    this.#nextCorrected = row + 1
    if (correctedCountry !== null && !countries.includes(correctedCountry)) {
      countries.push(correctedCountry)
    }
    country.push(correctedCountry === null ? -1 : countries.indexOf(correctedCountry))
  }

  #addDate({ year, formal, original }: LifeEvent): void {
    const { columns } = this
    const parsed = formal === null ? null : parseGedcomxDate(formal)
    const numbers: DatePoint | null =
      parsed !== null && parsed.year === year
        ? { year, month: parsed.month, day: parsed.day }
        : year === null
          ? null
          : { year, month: null, day: null }
    columns.month.push(numbers?.month ?? 0)
    columns.day.push(numbers?.day ?? 0)

    const isAbout = parsed?.approximate ?? false
    if (formal === null) columns.formal.push(FORMAL.none)
    else if (
      numbers !== null &&
      this.#dates.formal(numbers.year, numbers.month, numbers.day, isAbout) === formal
    ) {
      columns.formal.push(isAbout ? FORMAL.about : FORMAL.exact)
    } else {
      columns.formal.push(FORMAL.text)
      columns.text.push(this.#texts.ref(formal))
    }

    const style =
      original === null || numbers === null ? null : this.#dates.styleOf(original, numbers)
    if (original === null) columns.original.push(ORIGINAL.none)
    else if (style !== null) columns.original.push(ORIGINAL.style + style)
    else {
      columns.original.push(ORIGINAL.text)
      columns.text.push(this.#texts.ref(original))
    }
  }

  #place(id: string | null): number {
    const row = id === null ? undefined : this.#placeRows.get(id)
    if (row === undefined) return 0
    const back = this.#nextPlace - row
    this.#nextPlace = Math.max(this.#nextPlace, row + 1)
    return back < 0 ? back : back + 1
  }
}
