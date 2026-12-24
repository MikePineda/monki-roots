import { foldName, searchNames } from '@monkiroots/shared'
import * as z from 'zod'
import { yearRangeOf } from '#domain/tree_questions/number_range'
import { pageOf } from '#domain/tree_questions/page_of'
import { peopleMatching } from '#domain/tree_questions/people_filter'
import { QuestionError } from '#domain/tree_questions/question_error'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

/** Matches kept in order: a common name has thousands, and nobody reads that far. */
const MAX_MATCHES = 1000

export const searchPeople = defineTool({
  name: 'search_people',
  title: 'Search people by name',
  description:
    'Finds persons by any part of their name, without case or accents, the nearest to the viewer first. Use it to turn a name into an id for the other tools. A year range or a country narrows it down; persons without that datum are then left out. For lists that do not start from a name use query_people.',
  input: z.strictObject({
    name: schemas.nameText.describe('One or more words, or beginnings of words, in any order.'),
    born_from: schemas.bornFrom,
    born_to: schemas.bornTo,
    birth_country: schemas.birthCountry,
    viewer: schemas.viewer,
    limit: schemas.limit,
    cursor: schemas.cursor,
  }),
  output: z.object({
    people: z.array(schemas.personRow),
    ...schemas.page,
    capped: z.boolean().describe(`True when there are more than the ${MAX_MATCHES} best matches.`),
  }),
  run({ cursor, limit, ...question }, { explored, rows, snapshot }) {
    if (foldName(question.name).length < 2) {
      throw new QuestionError('The name needs at least two letters.')
    }
    const viewpoint = explored.seenFrom(question.viewer)
    const born = yearRangeOf('years of birth', question.born_from, question.born_to)
    const matches = peopleMatching(explored, { born, birthCountry: question.birth_country })
    const isFiltered = born !== undefined || question.birth_country !== undefined
    const names = isFiltered
      ? explored.names.map((name, row) => (matches(row) ? name : ''))
      : explored.names
    const found = searchNames(
      names,
      viewpoint.perspective.distances,
      question.name,
      MAX_MATCHES + 1
    )
    const page = pageOf(found.slice(0, MAX_MATCHES), {
      ...{ cursor, limit },
      question: ['search', snapshot.version, question],
    })
    return {
      people: page.rows.map((row) =>
        rows.related(row, viewpoint, viewpoint.generationsUp.get(row))
      ),
      ...{ total: page.total, next_cursor: page.next_cursor },
      capped: found.length > MAX_MATCHES,
    }
  },
})
