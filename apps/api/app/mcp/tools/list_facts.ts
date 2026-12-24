import { feedFacts } from '@monkiroots/shared'
import * as z from 'zod'
import { plainFact } from '#domain/tree_questions/plain_fact'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

export const listFacts = defineTool({
  name: 'list_facts',
  title: 'Curious facts',
  description:
    'The curious facts the app itself tells about the ancestors of the viewer: the oldest one, the longest life, the name handed down the longest, the largest family, countries of origin and more. Each has a kind, its numbers and the persons it is about. None is about a living person. A good start for "tell me something interesting".',
  input: z.strictObject({ viewer: schemas.viewer }),
  output: z.object({
    facts: z.array(
      z.object({
        kind: z.string(),
        details: z.record(z.string(), z.json()),
        people: z.array(schemas.personRow),
      })
    ),
  }),
  run({ viewer }, { explored, rows }) {
    const viewpoint = explored.seenFrom(viewer)
    return {
      facts: feedFacts(explored.graph, viewpoint.viewerId).map((fact) => {
        const { details, personIds } = plainFact(fact)
        return {
          ...{ kind: fact.kind, details },
          people: personIds.map((id) => {
            const row = explored.rowOf(id)
            return rows.related(row, viewpoint, viewpoint.generationsUp.get(row))
          }),
        }
      }),
    }
  },
})
