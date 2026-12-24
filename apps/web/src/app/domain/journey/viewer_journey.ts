import { spanningTree, type SpanningTree } from '../sky/spanning_tree'
import { surnamePerson, type SurnamePerson } from '../surnames/surname_person'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { writtenPlace, type WrittenPlace } from '../tree/written_place'
import { birthplaceOf, type Birthplace } from './birth_point'
import { filterKey, WHOLE_JOURNEY, type JourneyFilter } from './journey_filter'
import { journeyMembers } from './journey_members'
import { journeyNews, type JourneyNews } from './journey_news'
import { JOURNEY_PAGE } from './journey_page_size'
import type { JourneyRow } from './journey_row'
import { journeyRows } from './journey_rows'
import { journeyStep, type JourneyStep } from './journey_step'

/** Every step at once: the river, the words and the table need nothing else. */
export interface Journey {
  /** What it counts: an address can ask for a filter that leaves nobody. */
  filter: JourneyFilter
  /** The nearest generation first. */
  rows: JourneyRow[]
  /** In parallel with `rows`. */
  news: JourneyNews[][]
  /**
   * The countries of the whole journey, most ancestors first, whatever the filter: a country
   * keeps its colour.
   */
  countryCodes: string[]
  legendCutoffYear: number
}

/** Somebody of a step. */
export interface JourneyPerson extends SurnamePerson {
  place: WrittenPlace | null
}

export interface JourneyPersonsPage {
  total: number
  rows: JourneyPerson[]
}

interface View {
  key: string
  members: Uint8Array
  journey: Journey
}

/**
 * The journey of one viewer back through the generations. Each ancestor belongs to the
 * generation of the shortest path, the father's side first (`spanningTree`). The table of the
 * whole journey and the one of the last filter are kept: a step reads them.
 */
export class ViewerJourney {
  readonly #stars: SpanningTree
  /** Of each star, judged once: a step only looks them up. */
  readonly #birthplaces: Birthplace[]
  /** The same, only the countries. */
  readonly #countries: (string | null)[]
  readonly #whole: View
  #last: View

  /** Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    const { graph } = tree
    this.#stars = spanningTree(graph, viewerId)
    this.#birthplaces = Array.from(this.#stars.rows, (row) =>
      birthplaceOf(graph, graph.persons[row])
    )
    this.#countries = this.#birthplaces.map(({ countryCode }) => countryCode)
    this.#whole = this.#view(WHOLE_JOURNEY)!
    this.#last = this.#whole
  }

  journey(filter: JourneyFilter): Journey {
    return this.#viewOf(filter).journey
  }

  step(filter: JourneyFilter, generation: number): JourneyStep {
    const { members } = this.#viewOf(filter)
    return journeyStep(this.tree.graph, this.#stars, this.#birthplaces, members, generation)
  }

  /** Those of a step born in a country. `page` counts from 0; one past the end is empty. */
  persons(
    filter: JourneyFilter,
    asked: { generation: number; countryCode: string; page: number }
  ): JourneyPersonsPage {
    const { members } = this.#viewOf(filter)
    const { rows, generations } = this.#stars
    const { graph } = this.tree
    const found = [...rows.keys()].filter(
      (star) =>
        generations[star] === asked.generation &&
        members[star] === 1 &&
        this.#countries[star] === asked.countryCode
    )
    const start = asked.page * JOURNEY_PAGE
    return {
      total: found.length,
      rows: found.slice(start, start + JOURNEY_PAGE).map((star) => {
        const { id, birth } = graph.persons[rows[star]]
        return {
          ...surnamePerson(this.tree, id, generations[star]),
          place: writtenPlace(graph, birth),
        }
      }),
    }
  }

  /** What comes from a question has more in it than the filter. */
  #viewOf({ branch, follow }: JourneyFilter): View {
    const filter = { branch, follow }
    const key = filterKey(filter)
    if (key === this.#whole.key) return this.#whole
    if (key !== this.#last.key) {
      const view = this.#view(filter) ?? this.#view({ ...filter, follow: null }) ?? this.#whole
      this.#last = { ...view, key }
    }
    return this.#last
  }

  /** `null` for a filter that leaves nobody. */
  #view(filter: JourneyFilter): View | null {
    const members = journeyMembers(this.tree.graph, this.#stars, this.#countries, filter)
    if (members === null) return null
    const rows = journeyRows(this.tree, this.#stars, this.#countries, members, filter)
    return {
      key: filterKey(filter),
      members,
      journey: {
        filter,
        rows,
        news: this.#news(rows, filter),
        countryCodes: this.#whole?.journey.countryCodes ?? mostCommon(rows),
        legendCutoffYear: this.tree.legendCutoffYear,
      },
    }
  }

  /** Leaving everybody else behind is a choice of the reader: it is no news of the family. */
  #news(rows: JourneyRow[], filter: JourneyFilter): JourneyNews[][] {
    const { follow, branch } = filter
    if (follow === null) return journeyNews(rows, this.#countries[0])
    const nearer = this.#viewOf({ branch, follow: null }).journey
    const before = nearer.news.slice(0, follow.from - 1)
    const isLegend = before.flat().some(({ kind }) => kind === 'legend')
    const met = nearer.rows
      .slice(0, follow.from - 1)
      .flatMap(({ countries }) => countries.map(({ countryCode }) => countryCode))
    const own = this.#countries[0]
    const after = journeyNews(rows.slice(follow.from - 1), follow.countryCode, [
      ...met,
      ...(own === null ? [] : [own]),
    ])
    return [
      ...before,
      ...after.map((news) => news.filter(({ kind }) => !isLegend || kind !== 'legend')),
    ]
  }
}

function mostCommon(rows: readonly JourneyRow[]): string[] {
  const counts = new Map<string, number>()
  for (const { countryCode, count } of rows.flatMap(({ countries }) => countries)) {
    counts.set(countryCode, (counts.get(countryCode) ?? 0) + count)
  }
  return [...counts].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1)).map(([code]) => code)
}
