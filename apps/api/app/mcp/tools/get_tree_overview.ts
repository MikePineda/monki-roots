import { treeStats } from '@monkiroots/shared'
import type { LivingPolicy } from '@monkiroots/shared'
import * as z from 'zod'
import { countPerGeneration } from '#domain/tree_questions/count_per_generation'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

const LIVING_IN_WORDS: Record<LivingPolicy, string> = {
  hidden: 'Living persons are there without a name, dates or places.',
  name_only: 'Living persons are shown by name only, without dates or places.',
  full: 'Living persons are shown with everything the tree has about them.',
}

export const getTreeOverview = defineTool({
  name: 'get_tree_overview',
  title: 'Overview of the tree',
  description:
    'The numbers of the tree: persons, how many ancestors are known in each generation, how far back it goes, countries and surnames, who the root is, what is hidden about living persons and how old the data is. Call it first. Ancestors, generations and countries are seen from the viewer; the rest covers the whole tree.',
  input: z.strictObject({ viewer: schemas.viewer }),
  output: z.object({
    name: z.string(),
    root: schemas.personRow,
    viewer: schemas.personRow,
    persons: z.int(),
    living_persons: z.int(),
    ancestors: z.int().describe('Different persons, each counted once.'),
    deepest_generation: z.int().describe('By the longest path; 1 is a parent.'),
    ancestors_per_generation: schemas.generationCounts.describe(
      'Each ancestor in their nearest generation. 2 to the power of the generation would be all of them.'
    ),
    earliest_person: schemas.personRow.nullable(),
    countries_of_birth: z.object({ certain: z.int(), only_approximate: z.int() }),
    surnames: z.int(),
    reliability: z.object({ documented: z.int(), unsourced: z.int(), legendary: z.int() }),
    legend_cutoff_year: z.int().describe('Persons from before are legendary: unverifiable.'),
    living_policy: z.string(),
    snapshot: z.object({ version: z.int(), made_at: z.string() }),
  }),
  run({ viewer }, { name, explored, rows, snapshot }) {
    const viewpoint = explored.seenFrom(viewer)
    const { graph, annotated } = explored
    const stats = treeStats(graph, viewpoint.viewerId, annotated.legendCutoffYear)
    return {
      name,
      root: rows.plain(explored.rowOf(explored.rootPersonId)),
      viewer: rows.plain(explored.rowOf(viewpoint.viewerId)),
      persons: graph.persons.length,
      living_persons: stats.livingPersons,
      ancestors: stats.distinctAncestors,
      deepest_generation: stats.deepestGeneration,
      ancestors_per_generation: countPerGeneration(viewpoint.generationsUp.values()),
      earliest_person: stats.earliest && rows.plain(explored.rowOf(stats.earliest.personId)),
      countries_of_birth: {
        certain: stats.distinctBirthCountries,
        only_approximate: stats.approximateBirthCountries,
      },
      surnames: stats.distinctSurnames,
      reliability: stats.byReliability,
      legend_cutoff_year: annotated.legendCutoffYear,
      living_policy: LIVING_IN_WORDS[snapshot.livingPolicy],
      snapshot: { version: snapshot.version, made_at: snapshot.madeAt },
    }
  },
})
