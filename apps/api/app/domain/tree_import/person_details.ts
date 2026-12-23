import { countDroppedFact } from '#domain/tree_import/dropped_facts'
import type { DroppedFacts } from '#domain/tree_import/dropped_facts'
import { factKind } from '#domain/tree_import/fact_kind'
import { preferredName } from '#domain/tree_import/person_name'
import { storedDetails } from '#domain/tree_import/stored_details'
import type { PersonDetails } from '#domain/tree_import/stored_details'
import { asList, asRecord } from '#domain/tree_import/untrusted_value'
import type { UntrustedRecord } from '#domain/tree_import/untrusted_value'

/** Stored as the events of the person. */
const EVENT_TYPES = new Set(['http://gedcomx.org/Birth', 'http://gedcomx.org/Death'])

/**
 * The titles, occupations and further names of an exported person, in the order
 * of the file. Counts in `dropped` the facts that nothing stores.
 */
export function readPersonDetails(
  person: UntrustedRecord,
  displayName: string,
  dropped: DroppedFacts
): PersonDetails {
  const titles: unknown[] = []
  const occupations: unknown[] = []
  for (const fact of asList(person.facts).map(asRecord)) {
    if (typeof fact?.type !== 'string' || EVENT_TYPES.has(fact.type)) continue
    const kind = factKind(fact.type)
    if (kind === 'TitleOfNobility') titles.push(fact.value)
    else if (kind === 'Occupation') occupations.push(fact.value)
    else countDroppedFact(kind, dropped)
  }
  const preferred = preferredName(person)
  const otherNames = asList(person.names)
    .map(asRecord)
    .filter((name) => name !== preferred)
    .map(fullText)
  return storedDetails({ titles, occupations, otherNames }, displayName)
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
