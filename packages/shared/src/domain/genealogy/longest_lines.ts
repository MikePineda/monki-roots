import { ancestorsInOrder } from './ancestor_order.ts'
import { grandparentsOf } from './ancestor_paths.ts'
import type { GrandparentBranch } from './ancestor_paths.ts'
import { DEFAULT_GENERATION_YEARS } from './estimated_year.ts'
import { recordedCredibleYear } from './recorded_credible_year.ts'
import { DEFAULT_LEGEND_CUTOFF_YEAR, reliabilityArray } from './reliability.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** A line of descent that cannot be extended upwards. */
export interface AncestorLine {
  /** From the root up to the last known person. */
  personIds: string[]
  /** Generations above the root. */
  generations: number
  /** Recorded year of the last person, birth before death, when it can be true. */
  lastYear: number | null
}

/** `total` climbs as far as the tree goes; `documented` stops before the first legendary person. */
export type LineRanking = 'total' | 'documented'

export interface LongestLinesOptions {
  ranking?: LineRanking
  /** Lines per list, each ending at a different ancestor. Default 1. */
  limit?: number
  /** Only for the `documented` ranking. */
  cutoffYear?: number
  /** For the estimated years behind the `documented` ranking. */
  generationYears?: number
}

export interface LongestLines {
  /** Longest first. */
  overall: AncestorLine[]
  /** The same through each grandparent; empty when that grandparent is unknown or out of the ranking. */
  byGrandparent: Record<GrandparentBranch, AncestorLine[]>
}

export function longestLines(
  graph: TreeGraph,
  rootId: string,
  options: LongestLinesOptions = {}
): LongestLines {
  const {
    ranking = 'total',
    limit = 1,
    cutoffYear = DEFAULT_LEGEND_CUTOFF_YEAR,
    generationYears = DEFAULT_GENERATION_YEARS,
  } = options
  const root = personIndex(graph, rootId)
  const allowed =
    ranking === 'documented' ? beforeLegend(graph, cutoffYear, generationYears) : undefined
  const father = graph.fatherOf[root]
  const mother = graph.motherOf[root]
  const grandparents = grandparentsOf(graph, root)
  const linesFrom = (...start: number[]) => longestLinesAbove(graph, start, limit, allowed)

  return {
    overall: linesFrom(root),
    byGrandparent: {
      fathersFather: linesFrom(root, father, grandparents.fathersFather),
      fathersMother: linesFrom(root, father, grandparents.fathersMother),
      mothersFather: linesFrom(root, mother, grandparents.mothersFather),
      mothersMother: linesFrom(root, mother, grandparents.mothersMother),
    },
  }
}

function beforeLegend(graph: TreeGraph, cutoffYear: number, generationYears: number): Uint8Array {
  return Uint8Array.from(reliabilityArray(graph, cutoffYear, generationYears), (reliability) =>
    reliability === 'legendary' ? 0 : 1
  )
}

/** The longest lines that begin with the persons in `start` and continue above the last one. */
function longestLinesAbove(
  graph: TreeGraph,
  start: readonly number[],
  limit: number,
  allowed: Uint8Array | undefined
): AncestorLine[] {
  if (start.some((person) => person === NO_PERSON || allowed?.[person] === 0)) return []
  const { persons, fatherOf, motherOf } = graph
  const first = start[start.length - 1]
  const height = new Int32Array(persons.length).fill(-1)
  /** The child through which the longest line arrives. */
  const childBelow = new Int32Array(persons.length).fill(NO_PERSON)
  height[first] = 0

  const ends: number[] = []
  for (const person of ancestorsInOrder(graph, first, allowed)) {
    let isEnd = true
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (parent === NO_PERSON || allowed?.[parent] === 0) continue
      isEnd = false
      const candidate = height[person] + 1
      if (
        candidate > height[parent] ||
        (candidate === height[parent] && persons[person].id < persons[childBelow[parent]].id)
      ) {
        height[parent] = candidate
        childBelow[parent] = person
      }
    }
    if (isEnd) ends.push(person)
  }

  ends.sort((a, b) => height[b] - height[a] || compareEnds(graph, a, b))
  return ends.slice(0, Math.max(0, limit)).map((end) => {
    const above: number[] = []
    for (let person = end; person !== first; person = childBelow[person]) above.push(person)
    const line = [...start, ...above.reverse()]
    return {
      personIds: line.map((person) => persons[person].id),
      generations: line.length - 1,
      lastYear: recordedCredibleYear(graph, end),
    }
  })
}

/** Earliest known year first, unknown years last, then the smallest id. */
function compareEnds(graph: TreeGraph, a: number, b: number): number {
  const yearA = recordedCredibleYear(graph, a) ?? Number.MAX_SAFE_INTEGER
  const yearB = recordedCredibleYear(graph, b) ?? Number.MAX_SAFE_INTEGER
  return yearA - yearB || (graph.persons[a].id < graph.persons[b].id ? -1 : 1)
}
