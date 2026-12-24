import * as z from 'zod'
import { countPerGeneration } from '#domain/tree_questions/count_per_generation'
import { rangeOf, yearRangeOf } from '#domain/tree_questions/number_range'
import { pageOf } from '#domain/tree_questions/page_of'
import { peopleMatching } from '#domain/tree_questions/people_filter'
import { sortPeople } from '#domain/tree_questions/people_order'
import { peopleInScope, withinGenerations } from '#domain/tree_questions/people_scope'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

/** Both directions are one question: only the way to walk is another. */
function listRelatives(kind: 'ancestors' | 'descendants', title: string, description: string) {
  return defineTool({
    ...{ name: `list_${kind}`, title, description },
    input: z.strictObject({
      person: schemas.personId.optional().describe('Default: the root of the tree.'),
      generation_from: schemas.generation
        .optional()
        .describe(kind === 'ancestors' ? '1 is a parent.' : '1 is a child.'),
      generation_to: schemas.generation.optional(),
      born_from: schemas.bornFrom,
      born_to: schemas.bornTo,
      birth_country: schemas.birthCountry,
      surname: schemas.nameText.optional().describe('Whole words of the surname.'),
      gender: schemas.gender.optional(),
      reliability: schemas.reliability.optional(),
      limit: schemas.limit,
      cursor: schemas.cursor,
    }),
    output: z.object({
      people: z.array(schemas.personRow),
      ...schemas.page,
      per_generation: schemas.generationCounts.describe('Of everybody who matches.'),
    }),
    run({ cursor, limit, ...question }, { explored, rows, snapshot }) {
      const of = question.person ?? explored.rootPersonId
      const matches = peopleMatching(explored, {
        born: yearRangeOf('years of birth', question.born_from, question.born_to),
        ...{ birthCountry: question.birth_country, surname: question.surname },
        ...{ gender: question.gender, reliability: question.reliability },
      })
      const generations = rangeOf('generations', question.generation_from, question.generation_to)
      const people = new Map(
        [...withinGenerations(peopleInScope(explored, { kind, of }), generations)].filter(([row]) =>
          matches(row)
        )
      )
      const page = pageOf(sortPeople(explored.graph, people, 'generation', 'ascending'), {
        ...{ cursor, limit },
        question: [kind, snapshot.version, question],
      })
      const viewpoint = explored.seenFrom(of)
      return {
        people: page.rows.map((row) => rows.related(row, viewpoint, people.get(row)!)),
        ...{ total: page.total, next_cursor: page.next_cursor },
        per_generation: countPerGeneration(people.values()),
      }
    },
  })
}

export const listAncestors = listRelatives(
  'ancestors',
  'Ancestors of a person',
  'The ancestors of a person, the nearest generation first, with how many match in each generation. Narrow it by generation, year or country of birth, surname, gender or reliability. An ancestor reached by several lines is listed once, in the nearest generation. For numbers and rankings use query_people.'
)

export const listDescendants = listRelatives(
  'descendants',
  'Descendants of a person',
  'The descendants of a person, children first, with how many match in each generation. The same filters as list_ancestors. The tree mostly holds ancestors of its root, so the descendants of somebody old are only those it happens to know.'
)
