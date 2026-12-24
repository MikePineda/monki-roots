import { exampleAncestorPaths, kinshipView, nearestCommonAncestors } from '@monkiroots/shared'
import * as z from 'zod'
import { countText } from '#domain/tree_questions/count_text'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

/** Persons written out of one way up. */
const MAX_STEPS = 60
/** Persons written out in all: distant cousins can have hundreds of common ancestors. */
const MAX_PERSONS = 200

const way = z.object({
  generations: z.int(),
  path_count: z.string().describe('Different lines up to that ancestor, as text.'),
  persons: z
    .array(schemas.personRow)
    .describe('The shortest one, from the person up to the ancestor; cut when it is very long.'),
})

export const getRelationship = defineTool({
  name: 'get_relationship',
  title: 'How two persons are related',
  description:
    'What one person is to another, in words, with their nearest common ancestors and the shortest way up to each. Works for any two persons of the tree. No common ancestor does not mean strangers: relation also tells partners.',
  input: z.strictObject({
    person: schemas.personId,
    other: schemas.personId.describe('The one to describe: "other is the … of person".'),
  }),
  output: z.object({
    person: schemas.personRow,
    other: schemas.personRow,
    other_is: schemas.relation.describe('What other is to person.'),
    other_is_partner_of: schemas.relation
      .nullable()
      .describe('When related only through a partner: what that partner is to person.'),
    person_is: schemas.relation.describe('What person is to other.'),
    common_ancestor_count: z.int(),
    common_ancestors: z.array(
      z.object({ ancestor: schemas.personRow, from_person: way, from_other: way })
    ),
  }),
  run({ person, other }, { explored, rows }) {
    const { graph } = explored
    const [first, second] = [explored.rowOf(person), explored.rowOf(other)]
    const fromPerson = explored.seenFrom(person)
    const fromOther = explored.seenFrom(other)
    const { label, tie } = kinshipView(graph, fromPerson.perspective, second)
    const common = nearestCommonAncestors(graph, person, other)
    let persons = 0
    const fitting = common.filter(({ fromFirst, fromSecond }) => {
      persons += Math.min(fromFirst + 1, MAX_STEPS) + Math.min(fromSecond + 1, MAX_STEPS)
      return persons <= MAX_PERSONS
    })

    const wayUp = (viewpoint: typeof fromPerson, row: number, generations: number) => {
      const ancestorId = graph.persons[row].id
      const [path] = exampleAncestorPaths(graph, viewpoint.viewerId, ancestorId, 1)
      return {
        generations,
        path_count: countText(viewpoint.perspective.pathsTo(ancestorId)),
        persons: path
          .slice(0, MAX_STEPS)
          .map((id, generation) => rows.step(explored.rowOf(id), generation)),
      }
    }
    return {
      person: rows.plain(first),
      other: rows.plain(second),
      other_is: label,
      other_is_partner_of: tie?.partner ?? null,
      person_is: kinshipView(graph, fromOther.perspective, first).label,
      common_ancestor_count: common.length,
      common_ancestors: fitting.map(({ row, fromFirst, fromSecond }) => ({
        ancestor: rows.plain(row),
        from_person: wayUp(fromPerson, row, fromFirst),
        from_other: wayUp(fromOther, row, fromSecond),
      })),
    }
  },
})
