import { credibleYears, DEFAULT_GENERATION_YEARS } from './credible_years.ts'
import type { CredibleYears } from './credible_years.ts'
import { personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export { DEFAULT_GENERATION_YEARS } from './credible_years.ts'

export interface EstimatedYear {
  year: number
  /** True when it comes from the descendants, or from a mere limit: show it as "c. 1650". */
  isEstimate: boolean
}

/** Estimated years by graph position; `null` when no descendant has a year either. */
export function estimatedYearArray(
  graph: TreeGraph,
  generationYears: number = DEFAULT_GENERATION_YEARS
): (number | null)[] {
  return credibleYears(graph, generationYears).map(({ year }) => year)
}

/**
 * The credible year of a person (`credibleYears`), else the earliest estimated year among
 * their children minus one generation, else `null`. For a whole view use
 * `estimatedYears`.
 */
export function estimatedYear(
  graph: TreeGraph,
  personId: string,
  generationYears: number = DEFAULT_GENERATION_YEARS
): EstimatedYear | null {
  const index = personIndex(graph, personId)
  return withFlag(credibleYears(graph, generationYears)[index])
}

/** Every person who has a year or an estimate, by person id. */
export function estimatedYears(
  graph: TreeGraph,
  generationYears: number = DEFAULT_GENERATION_YEARS
): ReadonlyMap<string, EstimatedYear> {
  const byId = new Map<string, EstimatedYear>()
  for (const [index, years] of credibleYears(graph, generationYears).entries()) {
    const estimated = withFlag(years)
    if (estimated !== null) byId.set(graph.persons[index].id, estimated)
  }
  return byId
}

function withFlag({ year, yearIsEstimate }: CredibleYears): EstimatedYear | null {
  return year === null ? null : { year, isEstimate: yearIsEstimate }
}
