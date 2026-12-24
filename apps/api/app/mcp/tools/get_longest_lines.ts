import { GRANDPARENT_BRANCH_NAMES, longestLines } from '@monkiroots/shared'
import type { AncestorLine } from '@monkiroots/shared'
import * as z from 'zod'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

const branch = z.enum(['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'])

const line = z.object({
  generations: z.int(),
  last_person: schemas.personRow,
  last_year: z.int().nullable().describe('Recorded, never estimated.'),
  becomes_legendary_with: schemas.personRow
    .nullable()
    .describe('The first person of the line who cannot be verified; null when the line holds.'),
  persons: z.array(schemas.personRow).optional(),
})

export const getLongestLines = defineTool({
  name: 'get_longest_lines',
  title: 'The longest lines',
  description:
    'The longest line of ancestors through each grandparent of the viewer: how many generations, who it ends with and where it becomes legendary. With documented_only the lines stop before the first legendary person. Give one grandparent to get every person of that line.',
  input: z.strictObject({
    viewer: schemas.viewer,
    documented_only: z.boolean().default(false),
    grandparent: branch.optional(),
  }),
  output: z.object({
    lines: z.array(
      z.object({
        grandparent: branch,
        line: line.nullable().describe('null when that grandparent is not known.'),
      })
    ),
  }),
  run({ viewer, documented_only: documentedOnly, grandparent }, { explored, rows }) {
    const { viewerId } = explored.seenFrom(viewer)
    const { graph, annotated } = explored
    const { byGrandparent } = longestLines(graph, viewerId, {
      ranking: documentedOnly ? 'documented' : 'total',
      cutoffYear: annotated.legendCutoffYear,
    })
    const describe = ({ personIds, generations, lastYear }: AncestorLine) => {
      const step = (at: number) => rows.step(explored.rowOf(personIds[at]), at)
      const legend = personIds.findIndex((id) => annotated.reliability.get(id) === 'legendary')
      return {
        ...{ generations, last_year: lastYear },
        last_person: step(personIds.length - 1),
        becomes_legendary_with: legend === -1 ? null : step(legend),
        ...(grandparent && { persons: personIds.map((_, at) => step(at)) }),
      }
    }
    return {
      lines: GRANDPARENT_BRANCH_NAMES.filter(
        (name) => grandparent === undefined || name === grandparent
      ).map((name) => {
        const [longest] = byGrandparent[name]
        return { grandparent: name, line: longest ? describe(longest) : null }
      }),
    }
  },
})
