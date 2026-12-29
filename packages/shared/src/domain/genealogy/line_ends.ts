import {
  GRANDPARENT_BRANCH,
  GRANDPARENT_BRANCH_NAMES,
  grandparentBranchArray,
} from './ancestor_paths.ts'
import type { GrandparentBranch, GrandparentBranches } from './ancestor_paths.ts'
import { estimatedYearArray } from './estimated_year.ts'
import type { EstimatedYear } from './estimated_year.ts'
import { eventCountry } from './event_country.ts'
import type { EventCountry } from './event_country.ts'
import { generationArrays } from './generations.ts'
import { bestKnownYear } from './known_year.ts'
import { compareText } from './ranked_counts.ts'
import { DEFAULT_LEGEND_CUTOFF_YEAR, reliabilityArray } from './reliability.ts'
import type { Reliability } from './reliability.ts'
import { isRecorded, NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** An ancestor of whom a parent, or both, are not recorded. */
export interface LineEnd {
  /** Person id. */
  person: string
  /** The nearest one, 1 for a parent. */
  generation: number
  /** Every grandparent of the viewer they are reached through: `GRANDPARENT_BRANCH` bits. */
  branch: GrandparentBranches
  /** Birth, else death, else an estimate. `null` when nothing tells, and never estimated for the living. */
  year: EstimatedYear | null
  /** Of the birth. */
  country: EventCountry | null
  reliability: Reliability
}

export interface HalfOpenLine extends LineEnd {
  missing: 'father' | 'mother'
}

export interface LineEnds {
  /** Neither parent is recorded. Nearest generation first, then by id. */
  ends: LineEnd[]
  /** One parent is: the line goes on through the other. In the same order. */
  halfOpen: HalfOpenLine[]
  /**
   * How many of each every grandparent leads to. Somebody reached through
   * several counts in each of them, and a parent of the viewer in none.
   */
  byBranch: Record<GrandparentBranch, { ends: number; halfOpen: number }>
}

/** Where the lines of the viewer stop. The viewer is not one of the ends. */
export function lineEnds(
  graph: TreeGraph,
  viewerId: string,
  cutoffYear: number = DEFAULT_LEGEND_CUTOFF_YEAR
): LineEnds {
  const viewer = personIndex(graph, viewerId)
  const { ancestors, min } = generationArrays(graph, viewer)
  const branches = grandparentBranchArray(graph, ancestors)
  const estimates = estimatedYearArray(graph)
  const reliabilities = reliabilityArray(graph, cutoffYear)

  const endAt = (row: number): LineEnd => {
    const person = graph.persons[row]
    const known = bestKnownYear(person)
    const year = known ?? (person.living ? null : estimates[row])
    return {
      person: person.id,
      generation: min[row],
      branch: branches[row],
      year: year === null ? null : { year, isEstimate: known === null },
      country: eventCountry(graph, person.birth),
      reliability: reliabilities[row],
    }
  }

  const ends: LineEnd[] = []
  const halfOpen: HalfOpenLine[] = []
  for (const row of ancestors) {
    // A line ends at a record: whoever is on the way up without being one has no line of their own.
    if (row === viewer || !isRecorded(graph, row)) continue
    const noFather = graph.fatherOf[row] === NO_PERSON
    const noMother = graph.motherOf[row] === NO_PERSON
    if (noFather && noMother) ends.push(endAt(row))
    else if (noFather || noMother) {
      halfOpen.push({ ...endAt(row), missing: noFather ? 'father' : 'mother' })
    }
  }
  return {
    ends: ends.sort(nearestFirst),
    halfOpen: halfOpen.sort(nearestFirst),
    byBranch: Object.fromEntries(
      GRANDPARENT_BRANCH_NAMES.map((name) => [
        name,
        { ends: countIn(ends, name), halfOpen: countIn(halfOpen, name) },
      ])
    ) as LineEnds['byBranch'],
  }
}

function nearestFirst(a: LineEnd, b: LineEnd): number {
  return a.generation - b.generation || compareText(a.person, b.person)
}

function countIn(lines: readonly LineEnd[], name: GrandparentBranch): number {
  return lines.filter(({ branch }) => (branch & GRANDPARENT_BRANCH[name]) !== 0).length
}
