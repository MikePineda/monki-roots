import { ancestorsBornOnTheDayOf, foldName, pedigreeCollapse } from '@monkiroots/shared'
import * as z from 'zod'
import { countText } from '#domain/tree_questions/count_text'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

export const getCoincidences = defineTool({
  name: 'get_coincidences',
  title: 'Coincidences with the viewer',
  description:
    'Ancestors born on the same day of the year as the viewer, ancestors with the same given name, and ancestors the viewer descends from by several lines (cousins who married), with how many lines. A null birthday means that the exact day of the viewer is not known or is hidden.',
  input: z.strictObject({
    viewer: schemas.viewer,
    limit: z.int().min(1).max(50).default(10).describe('Persons of each kind.'),
  }),
  output: z.object({
    same_birthday: z
      .object({
        ...{ month: z.int(), day: z.int(), total: z.int() },
        people: z.array(schemas.personRow),
      })
      .nullable(),
    namesakes: z.object({ total: z.int(), people: z.array(schemas.personRow) }),
    several_lines: z.object({
      total: z.int(),
      people: z.array(schemas.personRow.extend({ path_count: z.string() })),
    }),
  }),
  run({ viewer, limit }, { explored, rows }) {
    const viewpoint = explored.seenFrom(viewer)
    const { graph } = explored
    const { viewerId, generationsUp } = viewpoint
    const write = (row: number) => rows.related(row, viewpoint, generationsUp.get(row))
    const birthday = ancestorsBornOnTheDayOf(graph, viewerId)
    const own = foldName(graph.persons[explored.rowOf(viewerId)].givenName)
    const namesakes = [...generationsUp.keys()].filter(
      (row) =>
        own !== '' && generationsUp.get(row) !== 0 && foldName(graph.persons[row].givenName) === own
    )
    namesakes.sort((a, b) => generationsUp.get(a)! - generationsUp.get(b)! || a - b)
    const { repeatedAncestors } = pedigreeCollapse(graph, viewerId)
    return {
      same_birthday: birthday && {
        ...{ month: birthday.month, day: birthday.day, total: birthday.rows.length },
        people: birthday.rows.slice(0, limit).map(write),
      },
      namesakes: { total: namesakes.length, people: namesakes.slice(0, limit).map(write) },
      several_lines: {
        total: repeatedAncestors.length,
        people: repeatedAncestors.slice(0, limit).map(({ personId, pathCount }) => ({
          ...write(explored.rowOf(personId)),
          path_count: countText(pathCount),
        })),
      },
    }
  },
})
