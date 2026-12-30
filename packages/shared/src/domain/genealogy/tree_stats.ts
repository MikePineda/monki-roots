import { generationArrays } from './generations.ts'
import { DEFAULT_GENERATION_YEARS } from './estimated_year.ts'
import { eventCountry } from './event_country.ts'
import { recordedCredibleYear } from './recorded_credible_year.ts'
import { DEFAULT_LEGEND_CUTOFF_YEAR, reliabilityArray } from './reliability.ts'
import type { Reliability } from './reliability.ts'
import { isRecorded, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** The numbers on the cover. Ancestors, generations and countries look from the root, the rest cover the whole tree. */
export interface TreeStats {
  /** Different ancestors of the root, the root not included. */
  distinctAncestors: number
  /** Generations up to the farthest ancestor, by the longest path. */
  deepestGeneration: number
  /** By a recorded year that can be true. */
  earliest: { year: number; personId: string } | null
  /** Ignoring case and surrounding spaces; empty surnames do not count. */
  distinctSurnames: number
  /** Countries of today in which an ancestor of the root was born, for certain. */
  distinctBirthCountries: number
  /** Further ones that only approximate places name. Never counted above. */
  approximateBirthCountries: number
  livingPersons: number
  byReliability: Record<Reliability, number>
}

export function treeStats(
  graph: TreeGraph,
  rootId: string,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR,
  generationYears: number = DEFAULT_GENERATION_YEARS
): TreeStats {
  const root = personIndex(graph, rootId)
  const { ancestors, max } = generationArrays(graph, root)
  let deepestGeneration = 0
  const countries = new Set<string>()
  const approximateCountries = new Set<string>()
  let distinctAncestors = 0
  for (const ancestor of ancestors) {
    // Whoever is no record is on the way up, and is no ancestor that the tree knows.
    if (ancestor === root || !isRecorded(graph, ancestor)) continue
    distinctAncestors++
    deepestGeneration = Math.max(deepestGeneration, max[ancestor])
    const country = eventCountry(graph, graph.persons[ancestor].birth)
    if (country === null) continue
    const found = country.approximate ? approximateCountries : countries
    found.add(country.countryCode)
  }
  for (const country of countries) approximateCountries.delete(country)

  const surnames = new Set<string>()
  let livingPersons = 0
  let earliest: TreeStats['earliest'] = null
  for (const [row, person] of graph.persons.slice(0, graph.recordedPersons).entries()) {
    const surname = person.surname.trim().toLowerCase()
    if (surname !== '') surnames.add(surname)
    if (person.living) livingPersons++
    const year = recordedCredibleYear(graph, row)
    if (year === null) continue
    if (
      earliest === null ||
      year < earliest.year ||
      (year === earliest.year && person.id < earliest.personId)
    ) {
      earliest = { year, personId: person.id }
    }
  }

  const byReliability = { documented: 0, unsourced: 0, legendary: 0 }
  const reliabilities = reliabilityArray(graph, cutoffYear, generationYears)
  for (const reliability of reliabilities.slice(0, graph.recordedPersons)) {
    byReliability[reliability]++
  }

  return {
    distinctAncestors,
    deepestGeneration,
    earliest,
    distinctSurnames: surnames.size,
    distinctBirthCountries: countries.size,
    approximateBirthCountries: approximateCountries.size,
    livingPersons,
    byReliability,
  }
}
