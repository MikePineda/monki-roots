import type { Person } from '@monkiroots/shared'
import { asList, asRecord, asText, isGedcomxType } from '#domain/tree_import/untrusted_value'
import type { UntrustedRecord } from '#domain/tree_import/untrusted_value'

type PersonName = Pick<Person, 'givenName' | 'surname' | 'displayName'>

/** The entry of `names` marked as preferred, else the first. */
export function preferredName(person: UntrustedRecord): UntrustedRecord | null {
  const names = asList(person.names).map(asRecord)
  return names.find((entry) => entry?.preferred === true) ?? names[0] ?? null
}

/**
 * The preferred name of an exported person, else the first. Without name parts
 * (an export without the details pass) only the display name is known: guessing
 * where a surname starts would invent data.
 */
export function readPersonName(person: UntrustedRecord): PersonName {
  const form = asRecord(asList(preferredName(person)?.nameForms)[0])
  const parts = asList(form?.parts).map(asRecord)
  const partOf = (type: string) =>
    parts
      .filter((part) => isGedcomxType(part?.type, type))
      .map((part) => asText(part?.value))
      .filter((value) => value !== null)
      .join(' ')

  const givenName = partOf('Given')
  const surname = partOf('Surname')
  return {
    givenName,
    surname,
    displayName:
      asText(asRecord(person.display)?.name) ??
      asText(form?.fullText) ??
      `${givenName} ${surname}`.trim(),
  }
}
