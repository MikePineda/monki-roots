import type { Person } from '@monkiroots/shared'
import { factKind } from '#domain/tree_import/dropped_facts'
import { preferredName } from '#domain/tree_import/person_name'
import { shortTexts } from '#domain/tree_import/short_texts'
import { asList, asRecord } from '#domain/tree_import/untrusted_value'
import type { UntrustedRecord } from '#domain/tree_import/untrusted_value'

type PersonDetails = Required<Pick<Person, 'titles' | 'occupations' | 'otherNames'>>

/** The titles, occupations and further names of an exported person, in the order of the file. */
export function readPersonDetails(person: UntrustedRecord, displayName: string): PersonDetails {
  const valuesOf = (kind: string) =>
    asList(person.facts)
      .map(asRecord)
      .filter((fact) => typeof fact?.type === 'string' && factKind(fact.type) === kind)
      .map((fact) => fact?.value)
  const preferred = preferredName(person)
  const others = asList(person.names)
    .map(asRecord)
    .filter((name) => name !== preferred)
  return {
    titles: shortTexts(valuesOf('TitleOfNobility')),
    occupations: shortTexts(valuesOf('Occupation')),
    otherNames: shortTexts(others.map(fullText), displayName),
  }
}

/** As it is written, else its parts in their order. */
function fullText(name: UntrustedRecord | null): string {
  const form = asRecord(asList(name?.nameForms)[0])
  if (typeof form?.fullText === 'string' && form.fullText.trim() !== '') return form.fullText
  return asList(form?.parts)
    .map((part) => asRecord(part)?.value)
    .filter((value) => typeof value === 'string')
    .join(' ')
}
