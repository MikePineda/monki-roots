import { personSheet } from '@monkiroots/shared'
import type { LifeEventView, PersonBrief } from '@monkiroots/shared'
import * as z from 'zod'
import { countText } from '#domain/tree_questions/count_text'
import { placeMarks, yearRow } from '#domain/tree_questions/person_row'
import * as schemas from '#mcp/schemas'
import { defineTool } from '#mcp/tool'

/** Of each kind of relative; `counts` says how many there are. */
const MAX_RELATIVES = 60

const event = z.object({
  date: schemas.dated.nullable(),
  date_as_written: z.string().nullable(),
  formal_date: z.string().nullable().describe('GEDCOM X.'),
  place: schemas.place.nullable(),
})
const lineage = z.enum(['biological', 'adoptive', 'step', 'unknown'])

export const getPerson = defineTool({
  name: 'get_person',
  title: 'One person in full',
  description:
    'Everything the app shows about one person: birth and death with their dates and places as written, titles, occupations, other names, sources, parents, partners, children and siblings, and what they are to the viewer. path_count says through how many different lines the viewer descends from them (0 when they are no ancestor).',
  input: z.strictObject({ person: schemas.personId, viewer: schemas.viewer }),
  output: z.object({
    person: schemas.personRow,
    given_name: z.string(),
    surname: z.string(),
    birth: event.nullable(),
    death: event.nullable(),
    titles: z.array(z.string()),
    occupations: z.array(z.string()),
    other_names: z.array(z.string()),
    source_count: z.int().nullable().describe('null when the export did not say.'),
    has_portrait: z.boolean(),
    parents: z.array(
      schemas.personRow.extend({
        lineage,
        followed: z.boolean().describe('False for a second set of parents, which no line follows.'),
      })
    ),
    partners: z.array(schemas.personRow.extend({ marriage: event.nullable() })),
    children: z.array(schemas.personRow.extend({ lineage, followed: z.boolean() })),
    siblings: z.array(
      schemas.personRow.extend({ half: z.boolean().describe('Only when the tree proves it.') })
    ),
    counts: z.object({ partners: z.int(), children: z.int(), siblings: z.int() }),
    relation_through: schemas.relation
      .nullable()
      .describe('For the partner of an ancestor: what that ancestor is to the viewer.'),
    path_count: z.string().describe('A whole number as text, or "about 1.23e30".'),
  }),
  async run({ person: id, viewer }, { explored, rows, portraits }) {
    const viewpoint = explored.seenFrom(viewer)
    const row = explored.rowOf(id)
    const sheet = personSheet(explored.annotated, explored.family, viewpoint.perspective, id)
    const person = explored.graph.persons[row]
    const shown = await portraits()
    const plain = ({ id: relative }: PersonBrief) => rows.plain(explored.rowOf(relative))
    // Everybody with a child in common is a partner too, whether or not a record says so.
    const listed = new Set(sheet.partners.map((partner) => partner.id))
    const partners = [
      ...sheet.partners,
      ...sheet.coParents
        .filter((parent) => !listed.has(parent.id))
        .map((parent) => ({ ...parent, marriage: null })),
    ]
    return {
      person: rows.related(row, viewpoint, viewpoint.generationsUp.get(row)),
      ...{ given_name: sheet.givenName, surname: sheet.surname },
      birth: eventRow(sheet.birth),
      death: eventRow(sheet.death),
      titles: [...(person.titles ?? [])],
      occupations: [...(person.occupations ?? [])],
      other_names: [...(person.otherNames ?? [])],
      source_count: sheet.sourceCount,
      has_portrait: shown.has(id),
      parents: sheet.parents.map((parent) => ({
        ...plain(parent),
        ...{ lineage: parent.lineage, followed: parent.preferred },
      })),
      partners: partners.slice(0, MAX_RELATIVES).map((partner) => ({
        ...plain(partner),
        marriage: eventRow(partner.marriage),
      })),
      children: sheet.children.slice(0, MAX_RELATIVES).map((child) => ({
        ...plain(child),
        ...{ lineage: child.lineage, followed: child.preferred },
      })),
      siblings: sheet.siblings
        .slice(0, MAX_RELATIVES)
        .map((sibling) => ({ ...plain(sibling), half: sibling.half })),
      counts: {
        partners: partners.length,
        children: sheet.children.length,
        siblings: sheet.siblings.length,
      },
      relation_through: sheet.kinship.tie?.partner ?? null,
      path_count: countText(sheet.pathCount),
    }
  },
})

/** The view already has the place as far as it can be believed. */
function eventRow(view: LifeEventView | null) {
  if (view === null) return null
  const { dated, original, formal, place, writtenPlace } = view
  return {
    ...{ date: yearRow(dated), date_as_written: original, formal_date: formal },
    place: writtenPlace && {
      ...{ name: writtenPlace.name, ...placeMarks(writtenPlace) },
      country: place?.countryCode?.toUpperCase() ?? null,
      approximate: place?.countryCode ? place.approximate : false,
    },
  }
}
