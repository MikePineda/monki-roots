import { ancestorsInOrder } from './ancestor_order.ts'
import { centuryOf } from './century.ts'
import { certainCountry, eventCountry } from './event_country.ts'
import type { EventCountry } from './event_country.ts'
import { credibleEventYear } from './recorded_credible_year.ts'
import { compareText, countOne, rankedCounts } from './ranked_counts.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** Both years included. With any of them, births without a credible year are left out. */
export interface OriginYears {
  fromYear?: number
  toYear?: number
}

/** Ancestors born in one country of today. */
export interface CountryCount {
  /** ISO 3166-1 alpha-2. */
  countryCode: string
  certain: number
  /** Born in a doubtful place: this is only its most likely country. Never counted above. */
  approximate: number
}

export interface CountryOrigins extends CountryCount {
  /** Of the recorded births, doubtful places included; `null` when none has a year. */
  earliestYear: number | null
  latestYear: number | null
}

export interface CenturyOrigins {
  /** Signed, see `centuryOf`. */
  century: number
  countries: CountryCount[]
}

export interface Migration {
  from: string
  to: string
  count: number
}

/** Where the viewer's ancestors were born: most ancestors first, then by country code. */
export function originsByCountry(
  graph: TreeGraph,
  viewerId: string,
  years: OriginYears = {}
): CountryOrigins[] {
  const byCountry = new Map<string, CountryOrigins>()
  for (const { country, year } of births(graph, viewerId)) {
    if (!isWithin(year, years)) continue
    const { countryCode } = country
    const origins = byCountry.get(countryCode) ?? {
      ...{ countryCode, certain: 0, approximate: 0 },
      ...{ earliestYear: null, latestYear: null },
    }
    byCountry.set(countryCode, origins)
    count(origins, country)
    if (year === null) continue
    origins.earliestYear = Math.min(origins.earliestYear ?? year, year)
    origins.latestYear = Math.max(origins.latestYear ?? year, year)
  }
  return [...byCountry.values()].sort(mostFirst)
}

/** The same counts for each century with a dated birth, earliest first. */
export function originsByCentury(graph: TreeGraph, viewerId: string): CenturyOrigins[] {
  const centuries = new Map<number, Map<string, CountryCount>>()
  for (const { country, year } of births(graph, viewerId)) {
    if (year === null) continue
    const century = centuryOf(year)
    const byCountry = centuries.get(century) ?? new Map<string, CountryCount>()
    centuries.set(century, byCountry)
    const { countryCode } = country
    const known = byCountry.get(countryCode) ?? { countryCode, certain: 0, approximate: 0 }
    byCountry.set(countryCode, known)
    count(known, country)
  }
  return [...centuries]
    .sort(([a], [b]) => a - b)
    .map(([century, byCountry]) => ({
      century,
      countries: [...byCountry.values()].sort(mostFirst),
    }))
}

/**
 * Children, the viewer or an ancestor, born in another country than a parent.
 * Only countries without doubt count. A child whose two parents come from one
 * country is one migration; from two countries, one from each. The years are
 * those in which the child was born. Most first, then by country code.
 */
export function migrations(
  graph: TreeGraph,
  viewerId: string,
  years: OriginYears = {}
): Migration[] {
  const { persons, fatherOf, motherOf } = graph
  const edges = new Map<string, number>()
  const bornIn = (row: number) =>
    row === NO_PERSON ? null : certainCountry(graph, persons[row].birth)
  for (const child of ancestorsInOrder(graph, personIndex(graph, viewerId))) {
    const to = isWithin(credibleEventYear(graph, child, 'birth'), years) ? bornIn(child) : null
    if (to === null) continue
    for (const from of new Set([bornIn(fatherOf[child]), bornIn(motherOf[child])])) {
      if (from !== null && from !== to) countOne(edges, `${from} ${to}`)
    }
  }
  return rankedCounts(edges).map(([edge, times]) => {
    const [from, to] = edge.split(' ')
    return { from, to, count: times }
  })
}

/** Every ancestor born in a country the tree tells, once, however many paths lead to them. */
function* births(
  graph: TreeGraph,
  viewerId: string
): Generator<{ country: EventCountry; year: number | null }> {
  const viewer = personIndex(graph, viewerId)
  for (const row of ancestorsInOrder(graph, viewer)) {
    const { birth } = graph.persons[row]
    const country = row === viewer ? null : eventCountry(graph, birth)
    if (country !== null) yield { country, year: credibleEventYear(graph, row, 'birth') }
  }
}

function isWithin(year: number | null, { fromYear, toYear }: OriginYears): boolean {
  if (year === null) return fromYear === undefined && toYear === undefined
  return year >= (fromYear ?? year) && year <= (toYear ?? year)
}

function count(origins: CountryCount, { approximate }: EventCountry): void {
  if (approximate) origins.approximate++
  else origins.certain++
}

function mostFirst(a: CountryCount, b: CountryCount): number {
  return (
    b.certain + b.approximate - (a.certain + a.approximate) ||
    compareText(a.countryCode, b.countryCode)
  )
}
