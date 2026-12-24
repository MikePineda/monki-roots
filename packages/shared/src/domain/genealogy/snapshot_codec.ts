import { COMPACT_SNAPSHOT_VERSION } from './compact_snapshot.ts'
import type { CompactSnapshot } from './compact_snapshot.ts'
import { decodeCompactSnapshot } from './compact_snapshot_reader.ts'
import { GENDERS, LINEAGES, PRECISIONS, ROLES } from './snapshot_codes.ts'
import type { Couple, LifeEvent, ParentLink, Person, Place, TreeData } from './tree_graph.ts'
import { UnsupportedSnapshotVersionError } from './unsupported_snapshot_version_error.ts'

export { UnsupportedSnapshotVersionError }

/** Of the tree pack and the stored source. What is served is a `CompactSnapshot`. */
export const SNAPSHOT_VERSION = 1

/** Position in `strings`, or -1 for `null`. */
type StringRef = number

/** Row in `persons`; `-1 - n` names an id that has no row and is string `n`. */
type PersonRef = number

/** The events that exist, one entry each; `row` says whose they are. */
export interface SnapshotEvents {
  row: number[]
  year: (number | null)[]
  formal: StringRef[]
  original: StringRef[]
  place: StringRef[]
}

/** Texts of which a person may have none or several, one entry each, in their order. */
export interface SnapshotTexts {
  row: number[]
  text: StringRef[]
}

/**
 * The first wire format, still that of the tree pack, of the stored source and of
 * what was imported before version 2: one array per field, the same position in
 * each array being the same person, link, couple or place.
 */
export interface TreeSnapshot {
  v: typeof SNAPSHOT_VERSION
  treeName: string
  rootPersonId: string
  generatedAt: string
  /** Every text that tends to repeat, once. */
  strings: string[]
  persons: {
    id: string[]
    givenName: StringRef[]
    surname: StringRef[]
    /** `null` when it is the given name, a space and the surname. */
    displayName: (string | null)[]
    gender: number[]
    living: (0 | 1)[]
    sourceCount: (number | null)[]
    birth: SnapshotEvents
    death: SnapshotEvents
    /** These came later: older snapshots do not have them, older readers ignore them. */
    titles?: SnapshotTexts
    occupations?: SnapshotTexts
    otherNames?: SnapshotTexts
  }
  links: {
    child: PersonRef[]
    parent: PersonRef[]
    role: number[]
    lineage: number[]
    preferred: (0 | 1)[]
  }
  couples: { person1: PersonRef[]; person2: PersonRef[]; marriage: SnapshotEvents }
  places: {
    id: string[]
    name: string[]
    lat: (number | null)[]
    lng: (number | null)[]
    countryCode: StringRef[]
    /** The rest came later: older snapshots do not have them, older readers ignore them. */
    precision?: number[]
    approximate?: (0 | 1)[]
    standardName?: StringRef[]
  }
}

/**
 * Encodes the tree as it is, in version 1: apply `redactLiving` first. It has no place for
 * `correctedCountry`: a source is stored as it was read, and corrected when it is served.
 */
export function encodeSnapshot(tree: TreeData, generatedAt: string): TreeSnapshot {
  const strings = new StringTable()
  const rowOf = new Map<string, number>()
  for (const [row, { id }] of tree.persons.entries()) rowOf.set(id, row)
  const personRef = (id: string): PersonRef => rowOf.get(id) ?? -1 - strings.ref(id)
  const { persons, parentLinks, couples, places } = tree

  return {
    v: SNAPSHOT_VERSION,
    treeName: tree.name,
    rootPersonId: tree.rootPersonId,
    generatedAt,
    strings: strings.values,
    persons: {
      id: persons.map(({ id }) => id),
      givenName: persons.map(({ givenName }) => strings.ref(givenName)),
      surname: persons.map(({ surname }) => strings.ref(surname)),
      displayName: persons.map((person) =>
        person.displayName === usualDisplayName(person.givenName, person.surname)
          ? null
          : person.displayName
      ),
      gender: persons.map(({ gender }) => GENDERS.indexOf(gender)),
      living: persons.map(({ living }) => (living ? 1 : 0)),
      sourceCount: persons.map(({ sourceCount }) => sourceCount),
      birth: encodeEvents(
        persons.map(({ birth }) => birth),
        strings
      ),
      death: encodeEvents(
        persons.map(({ death }) => death),
        strings
      ),
      titles: encodeTexts(
        persons.map(({ titles }) => titles),
        strings
      ),
      occupations: encodeTexts(
        persons.map(({ occupations }) => occupations),
        strings
      ),
      otherNames: encodeTexts(
        persons.map(({ otherNames }) => otherNames),
        strings
      ),
    },
    links: {
      child: parentLinks.map(({ childId }) => personRef(childId)),
      parent: parentLinks.map(({ parentId }) => personRef(parentId)),
      role: parentLinks.map(({ role }) => ROLES.indexOf(role)),
      lineage: parentLinks.map(({ lineage }) => LINEAGES.indexOf(lineage)),
      preferred: parentLinks.map(({ preferred }) => (preferred ? 1 : 0)),
    },
    couples: {
      person1: couples.map(({ person1Id }) => personRef(person1Id)),
      person2: couples.map(({ person2Id }) => personRef(person2Id)),
      marriage: encodeEvents(
        couples.map(({ marriage }) => marriage),
        strings
      ),
    },
    places: {
      id: places.map(({ id }) => id),
      name: places.map(({ name }) => name),
      lat: places.map(({ lat }) => lat),
      lng: places.map(({ lng }) => lng),
      countryCode: places.map(({ countryCode }) => strings.ref(countryCode)),
      precision: places.map(({ precision }) => PRECISIONS.indexOf(precision)),
      approximate: places.map(({ approximate }) => (approximate ? 1 : 0)),
      standardName: places.map(({ standardName }) => strings.ref(standardName)),
    },
  }
}

/**
 * Gives back the tree that was encoded, from any version. In version 2 the id of
 * a place is its position. Throws nothing but `UnsupportedSnapshotVersionError`:
 * for another version, for anything damaged in version 2, and for a version 1
 * that cannot be read. Version 1 is not checked value by value, but every person
 * needs one in each column, and only an exact 0 says that somebody is not living.
 */
export function decodeSnapshot(snapshot: TreeSnapshot | CompactSnapshot): TreeData {
  // The value comes from the network or from a cache, whatever its type says.
  const version = (snapshot as { v?: unknown } | null | undefined)?.v
  if (version === COMPACT_SNAPSHOT_VERSION) return decodeCompactSnapshot(snapshot)
  if (version !== SNAPSHOT_VERSION) throw new UnsupportedSnapshotVersionError(version)
  try {
    return decodeFirstVersion(snapshot as TreeSnapshot)
  } catch {
    // It reads without checking, so a table that is missing or no table ends here.
    throw new UnsupportedSnapshotVersionError(version)
  }
}

/** Those with a value for every person. */
const PERSON_COLUMNS = [
  'givenName',
  'surname',
  'displayName',
  'gender',
  'living',
  'sourceCount',
] as const

function decodeFirstVersion(snapshot: TreeSnapshot): TreeData {
  const { strings, persons, links, couples, places } = snapshot
  for (const column of PERSON_COLUMNS) {
    if (persons[column].length < persons.id.length) throw new RangeError(`${column} is too short`)
  }
  const text = (ref: StringRef) => (ref === -1 ? null : strings[ref])
  const personId = (ref: PersonRef) => (ref < 0 ? strings[-1 - ref] : persons.id[ref])
  const births = decodeEvents(persons.birth, persons.id.length, text)
  const deaths = decodeEvents(persons.death, persons.id.length, text)
  const titles = decodeTexts(persons.titles, persons.id.length, strings)
  const occupations = decodeTexts(persons.occupations, persons.id.length, strings)
  const otherNames = decodeTexts(persons.otherNames, persons.id.length, strings)
  const marriages = decodeEvents(couples.marriage, couples.person1.length, text)

  return {
    name: snapshot.treeName,
    rootPersonId: snapshot.rootPersonId,
    persons: persons.id.map((id, row): Person => {
      const givenName = strings[persons.givenName[row]]
      const surname = strings[persons.surname[row]]
      return {
        id,
        givenName,
        surname,
        displayName: persons.displayName[row] ?? usualDisplayName(givenName, surname),
        gender: GENDERS[persons.gender[row]],
        // A damaged value hides somebody rather than show somebody alive.
        living: persons.living[row] !== 0,
        birth: births[row],
        death: deaths[row],
        sourceCount: persons.sourceCount[row],
        titles: titles[row],
        occupations: occupations[row],
        otherNames: otherNames[row],
      }
    }),
    parentLinks: links.child.map((child, row): ParentLink => ({
      childId: personId(child),
      parentId: personId(links.parent[row]),
      role: ROLES[links.role[row]],
      lineage: LINEAGES[links.lineage[row]],
      preferred: links.preferred[row] === 1,
    })),
    couples: couples.person1.map((person1, row): Couple => ({
      person1Id: personId(person1),
      person2Id: personId(couples.person2[row]),
      marriage: marriages[row],
    })),
    places: places.id.map((id, row): Place => ({
      id,
      name: places.name[row],
      lat: places.lat[row],
      lng: places.lng[row],
      countryCode: text(places.countryCode[row]),
      // Unknown too when a later version added a code this one does not have.
      precision: PRECISIONS[places.precision?.[row] ?? -1] ?? 'unknown',
      approximate: places.approximate?.[row] === 1,
      standardName: text(places.standardName?.[row] ?? -1),
    })),
  }
}

function usualDisplayName(givenName: string, surname: string): string {
  return `${givenName} ${surname}`
}

class StringTable {
  readonly values: string[] = []
  readonly #refs = new Map<string, number>()

  ref(value: string | null): StringRef {
    if (value === null) return -1
    let ref = this.#refs.get(value)
    if (ref === undefined) {
      ref = this.values.push(value) - 1
      this.#refs.set(value, ref)
    }
    return ref
  }
}

function encodeEvents(events: readonly (LifeEvent | null)[], strings: StringTable): SnapshotEvents {
  const columns: SnapshotEvents = { row: [], year: [], formal: [], original: [], place: [] }
  for (const [row, event] of events.entries()) {
    if (event === null) continue
    columns.row.push(row)
    columns.year.push(event.year)
    columns.formal.push(strings.ref(event.formal))
    columns.original.push(strings.ref(event.original))
    columns.place.push(strings.ref(event.placeId))
  }
  return columns
}

function encodeTexts(
  lists: readonly (readonly string[] | undefined)[],
  strings: StringTable
): SnapshotTexts {
  const columns: SnapshotTexts = { row: [], text: [] }
  for (const [row, texts] of lists.entries()) {
    for (const text of texts ?? []) {
      columns.row.push(row)
      columns.text.push(strings.ref(text))
    }
  }
  return columns
}

/** Shared by everybody who has none: a tree may have a hundred thousand of them. */
const NO_TEXTS: readonly string[] = Object.freeze([])

function decodeTexts(
  columns: SnapshotTexts | undefined,
  count: number,
  strings: readonly string[]
): (readonly string[])[] {
  const lists = new Array<readonly string[]>(count).fill(NO_TEXTS)
  const own = new Map<number, string[]>()
  for (const [at, row] of (columns?.row ?? []).entries()) {
    const text = strings[columns!.text[at]]
    const texts = own.get(row)
    if (texts !== undefined) {
      texts.push(text)
      continue
    }
    const first = [text]
    own.set(row, first)
    lists[row] = first
  }
  return lists
}

function decodeEvents(
  columns: SnapshotEvents,
  count: number,
  text: (ref: StringRef) => string | null
): (LifeEvent | null)[] {
  const events = new Array<LifeEvent | null>(count).fill(null)
  for (const [at, row] of columns.row.entries()) {
    events[row] = {
      year: columns.year[at],
      formal: text(columns.formal[at]),
      original: text(columns.original[at]),
      placeId: text(columns.place[at]),
    }
  }
  return events
}
