import { generationArrays } from './generations.ts'
import { DEFAULT_GENERATION_YEARS } from './estimated_year.ts'
import { bestKnownYear } from './known_year.ts'
import { DEFAULT_LEGEND_CUTOFF_YEAR, reliabilityArray } from './reliability.ts'
import type { Reliability } from './reliability.ts'
import { personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** The numbers on the cover. The first two look from the root, the rest cover the whole tree. */
export interface TreeStats {
  /** Different ancestors of the root, the root not included. */
  distinctAncestors: number
  /** Generations up to the farthest ancestor, by the longest path. */
  deepestGeneration: number
  earliest: { year: number; personId: string } | null
  /** Ignoring case and surrounding spaces; empty surnames do not count. */
  distinctSurnames: number
  distinctBirthCountries: number
  livingPersons: number
  byReliability: Record<Reliability, number>
}

export function treeStats(
  graph: TreeGraph,
  rootId: string,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR,
  generationYears: number = DEFAULT_GENERATION_YEARS
): TreeStats {
  const { ancestors, max } = generationArrays(graph, personIndex(graph, rootId))
  let deepestGeneration = 0
  for (const person of ancestors) deepestGeneration = Math.max(deepestGeneration, max[person])

  const surnames = new Set<string>()
  const countries = new Set<string>()
  let livingPersons = 0
  let earliest: TreeStats['earliest'] = null
  for (const person of graph.persons) {
    const surname = person.surname.trim().toLowerCase()
    if (surname !== '') surnames.add(surname)
    const placeId = person.birth?.placeId ?? null
    const country = placeId === null ? null : graph.placesById.get(placeId)?.countryCode
    if (country) countries.add(country.toUpperCase())
    if (person.living) livingPersons++
    const year = bestKnownYear(person)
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
  for (const reliability of reliabilityArray(graph, cutoffYear, generationYears))
    byReliability[reliability]++

  return {
    distinctAncestors: ancestors.length - 1,
    deepestGeneration,
    earliest,
    distinctSurnames: surnames.size,
    distinctBirthCountries: countries.size,
    livingPersons,
    byReliability,
  }
}
