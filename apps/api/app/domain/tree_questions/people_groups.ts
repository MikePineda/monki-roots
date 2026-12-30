import { centuryOf, credibleYearOf, eventCountry, foldName, shownText } from '@monkiroots/shared'
import type { TreeGraph } from '@monkiroots/shared'
import { longestNameRuns } from '#domain/tree_questions/given_name_runs'
import { measureOf } from '#domain/tree_questions/person_measures'
import type { Measure } from '#domain/tree_questions/person_measures'
import { statisticsOf } from '#domain/tree_questions/statistics'
import type { Statistics } from '#domain/tree_questions/statistics'

export const GROUPINGS = [
  'century',
  'decade',
  'country',
  'surname',
  'given_name',
  'generation',
  'gender',
] as const
export type Grouping = (typeof GROUPINGS)[number]

export const GROUP_ORDERS = ['count', 'key', 'median', 'max', 'min', 'handed_down'] as const
export type GroupOrder = (typeof GROUP_ORDERS)[number]

export interface PeopleGroup {
  /** A signed century, the first year of a decade, a country code, a name as most write it. */
  key: string | number
  persons: number
  statistics: Statistics | null
  /** Graph positions of the longest run of a given name, the oldest first. */
  handedDown: number[]
}

export interface PeopleGroups {
  groups: PeopleGroup[]
  /** Those the grouping cannot place, for having no year, country or name. */
  ungrouped: number
}

/** By year of birth, or country of birth. Nobody is in two groups. */
export function groupPeople(
  graph: TreeGraph,
  people: ReadonlyMap<number, number | null>,
  by: Grouping,
  measure: Measure | null
): PeopleGroups {
  const members = new Map<string | number, number[]>()
  let ungrouped = 0
  for (const [row, generation] of people) {
    const key = keyOf(graph, row, generation, by)
    if (key === null) {
      ungrouped++
      continue
    }
    const group = members.get(key)
    if (group) group.push(row)
    else members.set(key, [row])
  }
  const runs = by === 'given_name' ? longestNameRuns(graph, new Set(people.keys())) : null
  const groups = Array.from(members, ([key, rows]): PeopleGroup => {
    const values =
      measure === null
        ? []
        : rows.map((row) => measureOf(graph, row, measure)).filter((value) => value !== null)
    return {
      key: by === 'surname' || by === 'given_name' ? mostWritten(graph, rows, by) : key,
      persons: rows.length,
      statistics: statisticsOf(values),
      handedDown: runs?.get(String(key)) ?? [],
    }
  })
  return { groups, ungrouped }
}

/** Largest first, but for `key`, which goes up. Groups without a value come last. */
export function sortGroups(groups: readonly PeopleGroup[], order: GroupOrder): PeopleGroup[] {
  const valueOf = ({ persons, statistics, handedDown }: PeopleGroup): number => {
    if (order === 'count') return persons
    if (order === 'handed_down') return handedDown.length
    return order === 'key' ? 0 : (statistics?.[order] ?? -1)
  }
  return [...groups].sort(
    (a, b) =>
      valueOf(b) - valueOf(a) ||
      (order === 'key' ? 0 : b.persons - a.persons) ||
      (a.key < b.key ? -1 : 1)
  )
}

function keyOf(
  graph: TreeGraph,
  row: number,
  generation: number | null,
  by: Grouping
): string | number | null {
  const person = graph.persons[row]
  const born = credibleYearOf(graph, person, 'birth')
  switch (by) {
    case 'century':
      return born && centuryOf(born)
    case 'decade':
      return born && Math.floor(born / 10) * 10
    case 'country':
      return eventCountry(graph, person.birth)?.countryCode ?? null
    case 'surname':
      return foldName(person.surname) || null
    case 'given_name':
      return foldName(person.givenName) || null
    case 'generation':
      return generation
    case 'gender':
      return person.gender
  }
}

/** The spelling most of them have; among equals the first in alphabetical order. */
function mostWritten(graph: TreeGraph, rows: readonly number[], by: 'surname' | 'given_name') {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const { surname, givenName } = graph.persons[row]
    const text = shownText(by === 'surname' ? surname : givenName)
    counts.set(text, (counts.get(text) ?? 0) + 1)
  }
  return [...counts].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1))[0][0]
}
