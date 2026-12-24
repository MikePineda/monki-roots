import * as z from 'zod'
import { isWithin, rangeOf } from '#domain/tree_questions/number_range'
import { QuestionError } from '#domain/tree_questions/question_error'
import { wholeJourney } from '#domain/tree_questions/whole_journey'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

const branch = z.enum(['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'])
const codes = z.array(z.string())

export const getJourney = defineTool({
  name: 'get_journey',
  title: 'The journey through the countries',
  description:
    'Where the ancestors of the viewer were born, one generation at a time: how many are known, how many of them have a certain country, and how many were born in each one. Each ancestor counts once, in their nearest generation. The news of a step say which countries appear going back, when another one becomes the largest and which are left behind.',
  input: z.strictObject({
    viewer: schemas.viewer,
    through: branch.optional().describe('Only the ancestors through that grandparent.'),
    generation_from: schemas.generation.optional().describe('1 is the parents.'),
    generation_to: schemas.generation.optional(),
  }),
  output: z.object({
    generations: z.array(
      z.object({
        generation: z.int(),
        known: z.int(),
        possible: z.int().nullable().describe('How many there could be; null when it says little.'),
        typical_year_of_birth: z
          .object({ year: z.int(), estimated: z.boolean() })
          .nullable()
          .describe('The middle one, never an average.'),
        mostly_legendary: z.boolean(),
        with_country: z.int().describe('The rest of the known ones have no certain country.'),
        countries: z.array(z.object({ country: z.string(), persons: z.int() })),
        appear: codes.describe('Countries nobody nearer was born in.'),
        largest_from_here: z.string().nullable(),
        left_behind: codes.describe('Countries with nobody any farther back.'),
      })
    ),
  }),
  run(question, { explored }) {
    const { viewerId } = explored.seenFrom(question.viewer)
    const range = rangeOf('generations', question.generation_from, question.generation_to) ?? {}
    const journey = wholeJourney(explored.annotated, viewerId, question.through ?? null)
    if (journey === null) throw new QuestionError('The viewer has no such grandparent in the tree.')
    const steps = journey.rows.map((row, at) => {
      const news = journey.news[at]
      const codesOf = (kind: 'appear' | 'left') =>
        news.flatMap((item) => (item.kind === kind ? item.countryCodes : []))
      const largest = news.find((item) => item.kind === 'largest')
      return {
        ...{ generation: row.generation, known: row.known, possible: row.possible },
        typical_year_of_birth: row.year && { year: row.year.year, estimated: row.year.isEstimate },
        ...{ mostly_legendary: row.isLegend, with_country: row.located },
        countries: row.countries.map(({ countryCode, count }) => ({
          ...{ country: countryCode, persons: count },
        })),
        appear: codesOf('appear'),
        largest_from_here: largest?.countryCode ?? null,
        left_behind: codesOf('left'),
      }
    })
    return {
      generations: steps.filter(({ generation }) => isWithin(generation, range)),
    }
  },
})
