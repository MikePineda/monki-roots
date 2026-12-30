import { GRANDPARENT_BRANCH, GRANDPARENT_BRANCH_NAMES } from '../ancestor_paths.ts'
import type { GrandparentBranch, GrandparentBranches } from '../ancestor_paths.ts'
import { centuryOf } from '../century.ts'
import { certainCountry } from '../event_country.ts'
import { recordedCredibleYear } from '../recorded_credible_year.ts'
import { countOne, rankedCounts } from '../ranked_counts.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { exactYear } from './exact_year.ts'
import type { ExactYear } from './exact_year.ts'
import { paternalSurnames } from './paternal_surnames.ts'
import { spellingsOf, surnameGroups } from './surname_groups.ts'
import type { SurnameGroup, SurnameGroups } from './surname_groups.ts'
import { surnameThreadFrom } from './surname_thread.ts'
import type { SurnameThread } from './surname_thread.ts'

const DEFAULT_LIMIT = 50
const TOP_COUNTRIES = 3
const MAX_OTHER_SPELLINGS = 10

export interface AncestorSurnamesOptions {
  /** Surnames in the answer. Default 50. */
  limit?: number
  /** Surnames of the ranking to skip, for the next page. Default 0. */
  offset?: number
}

export interface AncestorSurname {
  /** The most frequent spelling. */
  surname: string
  key: string
  /** Up to ten, most frequent first; `spellings` counts all, the first one included. */
  otherSpellings: string[]
  spellings: number
  /** Ancestors who carry it as their paternal surname. */
  ancestors: number
  nearestGeneration: number
  /** Grandparents through whom its carriers in that generation are reached; none for a parent. */
  nearestBranches: GrandparentBranch[]
  /** The same for all its carriers. */
  branches: GrandparentBranch[]
  earliestYear: ExactYear | null
  /** Signed, see `centuryOf`. Here a recorded "about 1650" counts too. */
  centuries: { from: number; to: number } | null
  /** Up to three countries of birth without doubt, most ancestors first. */
  countries: { countryCode: string; ancestors: number }[]
  /** From father to father without a break; among equals the one that starts nearest. */
  longestThread: SurnameThread
}

export interface AncestorSurnames {
  /** Of all the ancestors, whatever the page. */
  totals: {
    ancestors: number
    withoutSurname: number
    /** Different surnames. */
    distinct: number
    /** Of these, how many only one ancestor carries. */
    carriedByOne: number
  }
  /** Most carriers first, then the nearest, then by key. */
  surnames: AncestorSurname[]
}

/** The surnames of the viewer's ancestors, the viewer not included. */
export function ancestorSurnames(
  graph: TreeGraph,
  viewerId: string,
  options: AncestorSurnamesOptions = {}
): AncestorSurnames {
  const all = surnameGroups(graph, viewerId)
  const withSurname = all.groups.reduce((sum, { carriers }) => sum + carriers.length, 0)
  return {
    totals: {
      ancestors: all.ancestors.length,
      withoutSurname: all.ancestors.length - withSurname,
      distinct: all.groups.length,
      carriedByOne: all.groups.filter(({ carriers }) => carriers.length === 1).length,
    },
    surnames: describeGroups(graph, all, all.groups, options),
  }
}

/** One page of these groups, in their order. */
export function describeGroups(
  graph: TreeGraph,
  all: SurnameGroups,
  groups: readonly SurnameGroup[],
  { limit = DEFAULT_LIMIT, offset = 0 }: AncestorSurnamesOptions
): AncestorSurname[] {
  const start = Math.max(0, offset)
  const page = groups.slice(start, start + Math.max(0, limit))
  if (page.length === 0) return []
  const lengths = threadLengths(graph)
  return page.map((group) => describe(graph, group, all, lengths))
}

/** Persons in the thread that starts at each one, by graph position. */
function threadLengths(graph: TreeGraph): Int32Array {
  const { topologicalOrder, fatherOf } = graph
  const { bases } = paternalSurnames(graph)
  const lengths = new Int32Array(fatherOf.length).fill(1)
  // From the top down: the father is final when the turn of the child comes.
  for (let at = topologicalOrder.length - 1; at >= 0; at--) {
    const row = topologicalOrder[at]
    if (bases[row] === 'father') lengths[row] = lengths[fatherOf[row]] + 1
  }
  return lengths
}

function describe(
  graph: TreeGraph,
  { key, carriers, nearestGeneration }: SurnameGroup,
  { generationOf, branchesOf }: SurnameGroups,
  lengths: Int32Array
): AncestorSurname {
  const countries = new Map<string, number>()
  let nearestBranches = 0
  let branches = 0
  let earliestYear: ExactYear | null = null
  let firstYear = Number.POSITIVE_INFINITY
  let lastYear = Number.NEGATIVE_INFINITY
  let longest = carriers[0]
  for (const row of carriers) {
    const person = graph.persons[row]
    branches |= branchesOf[row]
    if (generationOf[row] === nearestGeneration) nearestBranches |= branchesOf[row]
    const exact = exactYear(graph, row)
    if (exact !== null && (earliestYear === null || exact.year < earliestYear.year)) {
      earliestYear = exact
    }
    const year = recordedCredibleYear(graph, row)
    if (year !== null) {
      firstYear = Math.min(firstYear, year)
      lastYear = Math.max(lastYear, year)
    }
    const country = certainCountry(graph, person.birth)
    if (country !== null) countOne(countries, country)
    const order =
      lengths[row] - lengths[longest] ||
      generationOf[longest] - generationOf[row] ||
      (person.id < graph.persons[longest].id ? 1 : -1)
    if (order > 0) longest = row
  }
  const [surname, ...others] = spellingsOf(graph, carriers)
  return {
    surname,
    key,
    otherSpellings: others.slice(0, MAX_OTHER_SPELLINGS),
    spellings: others.length + 1,
    ancestors: carriers.length,
    nearestGeneration,
    nearestBranches: branchNames(nearestBranches),
    branches: branchNames(branches),
    earliestYear,
    centuries:
      firstYear > lastYear ? null : { from: centuryOf(firstYear), to: centuryOf(lastYear) },
    countries: rankedCounts(countries)
      .slice(0, TOP_COUNTRIES)
      .map(([countryCode, ancestors]) => ({ countryCode, ancestors })),
    longestThread: surnameThreadFrom(graph, longest, generationOf[longest])!,
  }
}

/** The names of some `GRANDPARENT_BRANCH` bits, in the usual order. */
export function branchNames(branches: GrandparentBranches): GrandparentBranch[] {
  return GRANDPARENT_BRANCH_NAMES.filter((name) => (branches & GRANDPARENT_BRANCH[name]) !== 0)
}
