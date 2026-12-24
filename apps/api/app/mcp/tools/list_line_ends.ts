import { GRANDPARENT_BRANCH, lineEnds } from '@monkiroots/shared'
import type { GrandparentBranch, HalfOpenLine, LineEnd } from '@monkiroots/shared'
import * as z from 'zod'
import { countPerGeneration } from '#domain/tree_questions/count_per_generation'
import { isWithin, rangeOf } from '#domain/tree_questions/number_range'
import { pageOf } from '#domain/tree_questions/page_of'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

const branch = z.enum(['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'])
const byBranch = z.object({
  fathersFather: z.int(),
  fathersMother: z.int(),
  mothersFather: z.int(),
  mothersMother: z.int(),
})

export const listLineEnds = defineTool({
  name: 'list_line_ends',
  title: 'Where the lines stop',
  description:
    'The ancestors of the viewer whose parents are not recorded, the nearest first: where research could go on. missing "both" is the end of a line; "father" or "mother" means that the line goes on through the other one. Counts by generation, by country and by grandparent cover everybody who matches. The nearest documented ones are the most promising.',
  input: z.strictObject({
    viewer: schemas.viewer,
    missing: z.enum(['both', 'one']).default('both'),
    generation_from: schemas.generation.optional(),
    generation_to: schemas.generation.optional(),
    birth_country: schemas.birthCountry,
    through: branch.optional().describe('Only those reached through that grandparent.'),
    reliability: schemas.reliability.optional(),
    limit: schemas.limit,
    cursor: schemas.cursor,
  }),
  output: z.object({
    people: z.array(schemas.personRow.extend({ missing: z.enum(['both', 'father', 'mother']) })),
    ...schemas.page,
    per_generation: schemas.generationCounts,
    per_country: z.array(z.object({ country: z.string().nullable(), persons: z.int() })),
    per_grandparent: byBranch.describe('Somebody reached through several counts in each.'),
  }),
  run({ cursor, limit, ...question }, { explored, rows, snapshot }) {
    const viewpoint = explored.seenFrom(question.viewer)
    const { graph, annotated } = explored
    const all = lineEnds(graph, viewpoint.viewerId, annotated.legendCutoffYear)
    const generations = rangeOf('generations', question.generation_from, question.generation_to)
    const { birth_country: country, through, reliability } = question
    const found: (LineEnd | HalfOpenLine)[] = (
      question.missing === 'both' ? all.ends : all.halfOpen
    ).filter(
      (end) =>
        (generations === undefined || isWithin(end.generation, generations)) &&
        (country === undefined || end.country?.countryCode === country) &&
        (through === undefined || isThrough(end, through)) &&
        (reliability === undefined || end.reliability === reliability)
    )
    const page = pageOf(found, { cursor, limit, question: ['ends', snapshot.version, question] })
    const countThrough = (name: GrandparentBranch) =>
      found.filter((end) => isThrough(end, name)).length
    return {
      people: page.rows.map((end) => ({
        ...rows.related(explored.rowOf(end.person), viewpoint, end.generation),
        missing: 'missing' in end ? end.missing : ('both' as const),
      })),
      ...{ total: page.total, next_cursor: page.next_cursor },
      per_generation: countPerGeneration(found.map(({ generation }) => generation)),
      per_country: countCountries(found),
      per_grandparent: {
        fathersFather: countThrough('fathersFather'),
        fathersMother: countThrough('fathersMother'),
        mothersFather: countThrough('mothersFather'),
        mothersMother: countThrough('mothersMother'),
      },
    }
  },
})

function isThrough({ branch: branches }: LineEnd, name: GrandparentBranch): boolean {
  return (branches & GRANDPARENT_BRANCH[name]) !== 0
}

/** Most persons first; `null` is for those without a country. */
function countCountries(ends: readonly LineEnd[]) {
  const counts = new Map<string | null, number>()
  for (const { country } of ends) {
    const code = country?.countryCode ?? null
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return Array.from(counts, ([country, persons]) => ({ country, persons })).sort(
    (a, b) => b.persons - a.persons || ((a.country ?? '') < (b.country ?? '') ? -1 : 1)
  )
}
