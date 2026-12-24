import * as z from 'zod'
import { rangeOf, yearRangeOf } from '#domain/tree_questions/number_range'
import { pageOf } from '#domain/tree_questions/page_of'
import { peopleMatching } from '#domain/tree_questions/people_filter'
import {
  GROUPINGS,
  GROUP_ORDERS,
  groupPeople,
  sortGroups,
} from '#domain/tree_questions/people_groups'
import { SORT_FIELDS, sortPeople } from '#domain/tree_questions/people_order'
import { peopleInScope, withinGenerations } from '#domain/tree_questions/people_scope'
import { measureOf } from '#domain/tree_questions/person_measures'
import { QuestionError } from '#domain/tree_questions/question_error'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

const age = z.int().min(0).max(1000)
/** Persons of a run that are named; the whole of it is in `generations`. */
const MAX_RUN = 30

const input = z.strictObject({
  scope: z
    .enum(['all', 'ancestors', 'descendants'])
    .default('ancestors')
    .describe('ancestors of the viewer, descendants of the viewer, or everybody in the tree.'),
  viewer: schemas.viewer,
  born_from: schemas.bornFrom,
  born_to: schemas.bornTo,
  died_from: schemas.year.optional().describe('Recorded year of death.'),
  died_to: schemas.year.optional(),
  birth_country: schemas.birthCountry,
  death_country: schemas.country.optional(),
  surname: schemas.nameText.optional().describe('Whole words, without case or accents.'),
  given_name: schemas.nameText.optional().describe('Whole words, without case or accents.'),
  gender: schemas.gender.optional(),
  lifespan_min: age.optional().describe('Years lived.'),
  lifespan_max: age.optional(),
  children_min: age.optional().describe('Children the tree knows.'),
  children_max: age.optional(),
  age_at_child_min: age.optional().describe('Their age when some child was born.'),
  age_at_child_max: age.optional(),
  reliability: schemas.reliability.optional(),
  has_portrait: z.boolean().optional(),
  doubtful_birthplace: z.boolean().optional(),
  corrected_birthplace: z.boolean().optional(),
  generation_from: schemas.generation.optional().describe('Not with scope all.'),
  generation_to: schemas.generation.optional(),
  sort_by: z.enum(SORT_FIELDS).optional().describe('For persons. Default: born.'),
  direction: z.enum(['ascending', 'descending']).optional().describe('Default: ascending.'),
  group_by: z
    .enum(GROUPINGS)
    .optional()
    .describe('Counts instead of persons. Centuries, decades and countries are those of birth.'),
  measure: schemas.measure.optional().describe('With group_by: what to give statistics of.'),
  sort_groups_by: z
    .enum(GROUP_ORDERS)
    .optional()
    .describe('Largest first, key goes up. Default: count.'),
  min_group_size: z
    .int()
    .min(1)
    .max(100_000)
    .optional()
    .describe('With group_by: leaves out smaller groups, and those with fewer known values.'),
  limit: schemas.limit,
  cursor: schemas.cursor,
})

type Question = Omit<z.output<typeof input>, 'cursor' | 'limit'>

export const queryPeople = defineTool({
  name: 'query_people',
  title: 'Query the people of the tree',
  description: `Answers open questions over many persons: filter them, then sort them, or group them and get counts and statistics (known, min, median, max). Without group_by it returns persons with their lifespan, number of children and ages at the first and last child; with group_by it returns groups and no persons. All ages come from recorded years, so persons without them are not measured.

Examples:
- Who had the most children: sort_by children, direction descending.
- In which century did my ancestors live the longest: group_by century, measure lifespan, sort_groups_by median, min_group_size 10.
- Which given name was handed down the longest from parent to child: group_by given_name, sort_groups_by handed_down.
- How old were mothers at their first child, by century: gender female, group_by century, measure age_at_first_child, sort_groups_by key.
- Who lived past 100 with a source: lifespan_min 100, reliability documented.`,
  input,
  output: z.object({
    people: z
      .array(
        schemas.personRow.extend({
          lifespan: z.int().nullable(),
          children: z.int(),
          age_at_first_child: z.int().nullable(),
          age_at_last_child: z.int().nullable(),
        })
      )
      .optional(),
    groups: z
      .array(
        z.object({
          key: z
            .union([z.string(), z.int()])
            .describe(
              'A century (18 is 1701 to 1800, -1 is 100 to 1 BCE), the first year of a decade, a country code, a name, a generation or a gender.'
            ),
          persons: z.int(),
          statistics: z
            .object({ known: z.int(), min: z.number(), median: z.number(), max: z.number() })
            .nullable()
            .optional(),
          handed_down: z
            .object({
              generations: z.int(),
              persons: z.array(z.object({ id: z.string(), name: z.string() })),
            })
            .nullable()
            .optional()
            .describe('For given names: the longest run from parent to child, the oldest first.'),
        })
      )
      .optional(),
    ...schemas.page,
    matching: z.int().describe('Persons who pass the filters.'),
    ungrouped: z.int().optional().describe('Persons without what they are grouped by.'),
  }),
  async run({ cursor, limit, ...question }, { explored, rows, snapshot, portraits }) {
    requireSense(question)
    const viewpoint = explored.seenFrom(question.viewer)
    const { graph } = explored
    const generations = rangeOf('generations', question.generation_from, question.generation_to)
    const { has_portrait: wanted, scope } = question
    const matches = peopleMatching(explored, {
      born: yearRangeOf('years of birth', question.born_from, question.born_to),
      died: yearRangeOf('years of death', question.died_from, question.died_to),
      ...{ birthCountry: question.birth_country, deathCountry: question.death_country },
      ...{ surname: question.surname, givenName: question.given_name },
      ...{ gender: question.gender, reliability: question.reliability },
      lifespan: rangeOf('lifespans', question.lifespan_min, question.lifespan_max),
      children: rangeOf('children', question.children_min, question.children_max),
      ageAtChild: rangeOf(
        'ages at the birth of a child',
        question.age_at_child_min,
        question.age_at_child_max
      ),
      ...(wanted !== undefined && { portrait: { shown: await portraits(), wanted } }),
      doubtfulBirthplace: question.doubtful_birthplace,
      correctedBirthplace: question.corrected_birthplace,
    })
    const inScope = peopleInScope(
      explored,
      scope === 'all' ? { kind: scope } : { kind: scope, of: viewpoint.viewerId }
    )
    const people = new Map(
      [...withinGenerations(inScope, generations)].filter(([row]) => matches(row))
    )
    const asked = { cursor, limit, question: ['query', snapshot.version, question] }

    if (question.group_by === undefined) {
      const { sort_by: field = 'born', direction = 'ascending' } = question
      const page = pageOf(sortPeople(graph, people, field, direction), asked)
      return {
        people: page.rows.map((row) => ({
          ...rows.related(row, viewpoint, people.get(row) ?? undefined),
          lifespan: measureOf(graph, row, 'lifespan'),
          children: measureOf(graph, row, 'children')!,
          age_at_first_child: measureOf(graph, row, 'age_at_first_child'),
          age_at_last_child: measureOf(graph, row, 'age_at_last_child'),
        })),
        ...{ total: page.total, next_cursor: page.next_cursor, matching: people.size },
      }
    }

    const { group_by: by, measure = null, min_group_size: smallest = 1 } = question
    const { groups, ungrouped } = groupPeople(graph, people, by, measure)
    const large = groups.filter(
      ({ persons, statistics }) =>
        (measure === null ? persons : (statistics?.known ?? 0)) >= smallest
    )
    const page = pageOf(sortGroups(large, question.sort_groups_by ?? 'count'), asked)
    return {
      groups: page.rows.map(({ key, persons, statistics, handedDown }) => ({
        ...{ key, persons },
        ...(measure !== null && { statistics }),
        ...(by === 'given_name' && {
          handed_down:
            handedDown.length < 2
              ? null
              : {
                  generations: handedDown.length,
                  persons: handedDown.slice(0, MAX_RUN).map((row) => ({
                    id: graph.persons[row].id,
                    name: graph.persons[row].displayName,
                  })),
                },
        }),
      })),
      ...{ total: page.total, next_cursor: page.next_cursor, matching: people.size, ungrouped },
    }
  },
})

/** Says what does not go together, instead of leaving out half of the question in silence. */
function requireSense(question: Question): void {
  const { scope, group_by: groupBy, measure, sort_groups_by: order } = question
  const refuse = (isWrong: boolean, message: string) => {
    if (isWrong) throw new QuestionError(message)
  }
  refuse(
    scope === 'all' &&
      (question.generation_from !== undefined ||
        question.generation_to !== undefined ||
        question.sort_by === 'generation' ||
        groupBy === 'generation'),
    'Generations need a scope of ancestors or descendants.'
  )
  if (groupBy === undefined) {
    refuse(
      measure !== undefined || order !== undefined || question.min_group_size !== undefined,
      'measure, sort_groups_by and min_group_size need group_by.'
    )
    return
  }
  refuse(
    question.sort_by !== undefined || question.direction !== undefined,
    'With group_by there are no persons to sort: use sort_groups_by.'
  )
  refuse(
    ['median', 'max', 'min'].includes(order ?? '') && measure === undefined,
    'To sort groups by median, max or min, say of which measure.'
  )
  refuse(
    order === 'handed_down' && groupBy !== 'given_name',
    'Only given names are handed down: use group_by given_name.'
  )
}
