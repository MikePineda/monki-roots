import {
  centuryOf,
  eventCountry,
  personIndex,
  surnameCarriers,
  type TreeGraph,
} from '@monkiroots/shared'
import { deceasedYear } from './deceased_year'

/** When and where a surname was carried, as far as the dead who carried it tell. */
export interface OriginsOfASurname {
  /** Of the recorded years. */
  centuries: { from: number; to: number } | null
  /** Where most of them were born, as far as the tree is certain. */
  countryCode: string | null
}

/** The answers of the core count the living too, and a surname with one carrier would tell of them. */
export function originsOfASurname(
  graph: TreeGraph,
  viewerId: string,
  key: string
): OriginsOfASurname {
  const { carriers } = surnameCarriers(graph, viewerId, key, { limit: Infinity })!
  const dead = carriers
    .map(({ personId }) => graph.persons[personIndex(graph, personId)])
    .filter(({ living }) => !living)
  const centuries: number[] = []
  const births = new Map<string, number>()
  for (const person of dead) {
    const year = deceasedYear(graph, person)
    if (year !== null) centuries.push(centuryOf(year.year))
    const country = eventCountry(graph, person.birth)
    if (country === null || country.approximate) continue
    births.set(country.countryCode, (births.get(country.countryCode) ?? 0) + 1)
  }
  centuries.sort((a, b) => a - b)
  // Among equals the first by its code, so the answer does not depend on the order of the tree.
  const [most] = [...births].sort(([a, ofA], [b, ofB]) => ofB - ofA || (a < b ? -1 : 1))
  return {
    centuries: centuries.length === 0 ? null : { from: centuries[0], to: centuries.at(-1)! },
    countryCode: most?.[0] ?? null,
  }
}
