import {
  ancestorGenerations,
  centuryOf,
  type EstimatedYear,
  eventCountry,
  eventPlace,
  isRecorded,
  isTooBroadPlace,
  type KinshipLocale,
  migrations,
  originsByCountry,
  type OriginYears,
  personIndex,
  type Place,
} from '@monkiroots/shared'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { personRef, type PersonRef } from '../tree/person_ref'
import { credibleYearOf } from '../tree/person_year'
import { writtenPlace, type WrittenPlace } from '../tree/written_place'
import { recordedAbout } from '../timeline/recorded_about'
import { BIRTH_PAGE } from './birth_page_size'
import { centuriesBetween, yearsOfCentury } from './century_span'
import type { OriginsPeriod, OriginsSummary } from './origin_counts'

/** An ancestor who was born in the country that was asked. */
export interface BirthView extends PersonRef {
  /** The nearest one, 1 for a parent. */
  generation: number
  /** By that generation: "8.º abuelo". */
  kinship: Record<KinshipLocale, string>
  year: EstimatedYear | null
  place: WrittenPlace | null
  /** The country is only the most likely one. */
  approximate: boolean
  legendary: boolean
}

export interface BirthsPage {
  countryCode: string
  century: number | null
  /** Everybody born there and then, not only those of this page. */
  total: number
  /** Nearest generation first, then the latest born. */
  rows: BirthView[]
}

interface Birth {
  /** Position in the graph. */
  row: number
  generation: number
  /** One that can be true: it decides the century. */
  year: number | null
  /** `null` when the tree does not tell. */
  countryCode: string | null
  approximate: boolean
  /** As far as it can be believed: see `eventPlace`. */
  birthPlace: Place | null
}

/** Where the ancestors of one viewer were born: worked out once, for every century. */
export class ViewerOrigins {
  readonly #births: Birth[] = []
  #summary: OriginsSummary | null = null
  /** The last list asked: it is read page by page. */
  #asked: { key: string; births: Birth[] } | null = null

  /** Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    const { graph } = tree
    for (const [id, { min }] of ancestorGenerations(graph, viewerId)) {
      const row = personIndex(graph, id)
      // Whoever is no record was born nowhere that could be unknown.
      if (id === viewerId || !isRecorded(graph, row)) continue
      const { birth } = graph.persons[row]
      const country = eventCountry(graph, birth)
      this.#births.push({
        row,
        generation: min,
        year: credibleYearOf(graph, graph.persons[row], 'birth'),
        countryCode: country?.countryCode ?? null,
        approximate: country?.approximate ?? false,
        birthPlace: eventPlace(graph, birth),
      })
    }
    this.#births.sort(
      (a, b) =>
        a.generation - b.generation ||
        (b.year ?? -Infinity) - (a.year ?? -Infinity) ||
        a.row - b.row
    )
  }

  summary(): OriginsSummary {
    this.#summary ??= this.#countEverything()
    return this.#summary
  }

  /** `page` counts from 0; one past the end is empty. */
  bornIn(countryCode: string, century: number | null, page: number): BirthsPage {
    const key = `${countryCode} ${century}`
    if (this.#asked?.key !== key) {
      const births = this.#births.filter(
        (birth) => birth.countryCode === countryCode && isFrom(birth, century)
      )
      this.#asked = { key, births }
    }
    const { births } = this.#asked
    const start = page * BIRTH_PAGE
    return {
      countryCode,
      century,
      total: births.length,
      rows: births.slice(start, start + BIRTH_PAGE).map((birth) => this.#view(birth)),
    }
  }

  #countEverything(): OriginsSummary {
    const known = this.#births.filter(({ countryCode }) => countryCode !== null)
    const dated = known.flatMap(({ year }) => (year === null ? [] : [centuryOf(year)]))
    return {
      whole: this.#period(null),
      centuries: centuriesBetween(dated).map((century) => this.#period(century)),
      undated: known.length - dated.length,
      unplaced: this.#births.filter(
        ({ countryCode, birthPlace }) => countryCode === null && birthPlace?.name.trim()
      ).length,
      viewerCountry: this.#viewerCountry(),
    }
  }

  #viewerCountry(): string | null {
    const { graph } = this.tree
    const country = eventCountry(graph, graph.persons[personIndex(graph, this.viewerId)].birth)
    return country === null || country.approximate ? null : country.countryCode
  }

  #period(century: number | null): OriginsPeriod {
    const { graph } = this.tree
    const years: OriginYears = century === null ? {} : yearsOfCentury(century)
    const unknown = this.#births.filter(
      (birth) => birth.countryCode === null && isFrom(birth, century)
    )
    const places = new Map(
      unknown.flatMap(({ birthPlace }) => (birthPlace ? [[birthPlace.id, birthPlace]] : []))
    )
    return {
      century,
      countries: originsByCountry(graph, this.viewerId, years),
      moves: migrations(graph, this.viewerId, years),
      unknown: unknown.length,
      tooBroadPlaces: [...places.values()].filter(isTooBroad).length,
    }
  }

  #view({ row, generation, approximate }: Birth): BirthView {
    const { graph, reliability } = this.tree
    const person = graph.persons[row]
    const year = credibleYearOf(graph, person, 'birth')
    return {
      ...personRef(person),
      generation,
      kinship: ancestorKinship(generation, person.gender),
      year: year === null ? null : { year, isEstimate: recordedAbout(person.birth) },
      place: writtenPlace(graph, person.birth),
      approximate,
      legendary: reliability.get(person.id) === 'legendary',
    }
  }
}

/** By the text the import read the country from. */
function isTooBroad({ standardName, name }: Place): boolean {
  return isTooBroadPlace(standardName ?? name)
}

function isFrom({ year }: Birth, century: number | null): boolean {
  return century === null || (year !== null && centuryOf(year) === century)
}
