import * as z from 'zod'
import { MEASURES } from '#domain/tree_questions/person_measures'

/** Rows of one page. */
export const MAX_ROWS = 100

const FARTHEST_GENERATION = 1000

// What a tool takes ----------------------------------------------------------

export const personId = z.string().min(1).max(200)
export const viewer = personId
  .optional()
  .describe('Id of the person who looks at the tree. Default: the root of the tree.')
export const cursor = z
  .string()
  .max(40)
  .optional()
  .describe('next_cursor of the previous page, with the same other arguments.')
export const limit = z.int().min(1).max(MAX_ROWS).default(25).describe('Rows of a page.')
export const year = z.int().min(-9999).max(9999)
export const country = z
  .string()
  .regex(/^[A-Za-z]{2}$/)
  .transform((code) => code.toUpperCase())
export const generation = z.int().min(1).max(FARTHEST_GENERATION)
export const nameText = z.string().trim().min(1).max(120)
export const gender = z.enum(['male', 'female', 'unknown'])
export const reliability = z.enum(['documented', 'unsourced', 'legendary'])

export const bornFrom = year.optional().describe('Recorded year of birth, signed: -44 is 44 BCE.')
export const bornTo = year.optional()
export const birthCountry = country
  .optional()
  .describe('Country of birth as of today, ISO 3166-1 alpha-2, e.g. ES.')

// What a tool answers --------------------------------------------------------

export const dated = z.object({ year: z.int(), about: z.boolean() })
export const place = z.object({
  name: z.string(),
  country: z.string().nullable(),
  approximate: z.boolean().describe('The country is only the most likely one.'),
  doubtful: z.boolean().describe('Not believed: only what was written is left.'),
  corrected: z
    .literal(true)
    .optional()
    .describe('Whoever keeps the tree gave the country, which is not what name says.'),
})
export const relation = z.object({ es: z.string(), en: z.string() })
export const personRow = z.object({
  id: z.string(),
  name: z.string().nullable(),
  living: z.boolean(),
  gender,
  born: dated.nullable(),
  died: dated.nullable(),
  estimated_year: z.int().nullable(),
  birthplace: place.nullable(),
  reliability,
  generation: z.int().optional(),
  relation: relation.optional(),
  path: z.string(),
})
export const page = {
  total: z.int().describe('Rows of all pages together.'),
  next_cursor: z.string().nullable(),
}
export const generationCounts = z.array(z.object({ generation: z.int(), persons: z.int() }))
export const measure = z.enum(MEASURES)
