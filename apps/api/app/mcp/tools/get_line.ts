import { exampleAncestorPaths } from '@monkiroots/shared'
import * as z from 'zod'
import { countText } from '#domain/tree_questions/count_text'
import { QuestionError } from '#domain/tree_questions/question_error'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

/** Of all lines together, the first one apart: it always comes whole. */
const MAX_PERSONS = 200

export const getLine = defineTool({
  name: 'get_line',
  title: 'The line up to an ancestor',
  description:
    'The chain of persons, parent by parent, from the viewer up to one ancestor: the shortest line, and others when asked. path_count says how many there are in all.',
  input: z.strictObject({
    ancestor: schemas.personId,
    viewer: schemas.viewer,
    lines: z.int().min(1).max(5).default(1).describe('How many to write out, shortest first.'),
  }),
  output: z.object({
    path_count: z.string().describe('A whole number as text, or "about 1.23e30".'),
    lines: z.array(z.object({ generations: z.int(), persons: z.array(schemas.personRow) })),
    left_out: z.int().describe('Lines asked for that did not fit.'),
  }),
  run({ ancestor, viewer, lines }, { explored, rows }) {
    explored.rowOf(ancestor)
    const { viewerId, perspective } = explored.seenFrom(viewer)
    const count = perspective.pathsTo(ancestor)
    if (count === 0n) {
      throw new QuestionError(
        'That person is not an ancestor of the viewer. Use get_relationship for any two persons.'
      )
    }
    const paths = exampleAncestorPaths(explored.graph, viewerId, ancestor, lines)
    let persons = 0
    const fitting = paths.filter((path, index) => {
      persons += path.length
      return index === 0 || persons <= MAX_PERSONS
    })
    return {
      path_count: countText(count),
      lines: fitting.map((path) => ({
        generations: path.length - 1,
        persons: path.map((id, generation) => rows.step(explored.rowOf(id), generation)),
      })),
      left_out: paths.length - fitting.length,
    }
  },
})
