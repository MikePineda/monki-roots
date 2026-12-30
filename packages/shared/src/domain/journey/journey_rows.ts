import type { AnnotatedTree } from '../explorer/annotated_tree.ts'
import type { SpanningTree } from './spanning_tree.ts'
import type { JourneyFilter } from './journey_filter.ts'
import type { JourneyRow } from './journey_row.ts'
import { mostBornBefore } from './most_born_before.ts'
import { possibleAncestors } from './possible_ancestors.ts'
import { typicalYear } from './typical_year.ts'

/** A row for each generation with somebody, the parents first. Stars come by generation. */
export function journeyRows(
  { graph, legendCutoffYear }: AnnotatedTree,
  { rows, generations }: SpanningTree,
  countries: readonly (string | null)[],
  members: Uint8Array,
  filter: JourneyFilter
): JourneyRow[] {
  const steps: number[][] = []
  for (let star = 1; star < rows.length; star++) {
    if (members[star] === 1) (steps[generations[star] - 1] ??= []).push(star)
  }
  // A follower's ancestors can all be nearer by another path: a step without anybody still counts.
  return Array.from(steps, (stars = [], at) => {
    const persons = stars.map((star) => graph.persons[rows[star]])
    const counts = new Map<string, number>()
    for (const star of stars) {
      const code = countries[star]
      if (code !== null) counts.set(code, (counts.get(code) ?? 0) + 1)
    }
    const byCountry = [...counts].map(([countryCode, count]) => ({ countryCode, count }))
    return {
      generation: at + 1,
      known: stars.length,
      possible: possibleAncestors(at + 1, filter),
      year: typicalYear(graph, persons),
      isLegend: mostBornBefore(graph, persons, legendCutoffYear),
      located: byCountry.reduce((sum, { count }) => sum + count, 0),
      countries: byCountry.sort(
        (a, b) => b.count - a.count || (a.countryCode < b.countryCode ? -1 : 1)
      ),
    }
  })
}
