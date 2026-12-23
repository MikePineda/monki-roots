import { asRecord } from '#domain/tree_import/untrusted_value'

/** Facts of a person that no import stores. A kind outside this list is only `other`. */
const KNOWN_KINDS = [
  'LifeSketch',
  'Burial',
  'Christening',
  'Residence',
  'MilitaryService',
  'Caste',
  'Religion',
  'Nationality',
] as const

/** `custom` types are written by hand (`data:,…`), so their text may say anything. */
export type DroppedFactKind = (typeof KNOWN_KINDS)[number] | 'custom' | 'other'

/** How many facts of each kind an import left out. Holds no text of the file: safe to print. */
export type DroppedFacts = Partial<Record<DroppedFactKind, number>>

/** The kinds that are stored, each somewhere else. */
const READ_TYPES = new Set(['http://gedcomx.org/Birth', 'http://gedcomx.org/Death'])
const READ_KINDS = new Set(['TitleOfNobility', 'Occupation'])

export function countDroppedFacts(facts: readonly unknown[], dropped: DroppedFacts): void {
  for (const fact of facts) {
    const type = asRecord(fact)?.type
    if (typeof type !== 'string' || READ_TYPES.has(type)) continue
    const kind = factKind(type)
    if (kind !== null && READ_KINDS.has(kind)) continue
    const known =
      kind === null ? 'custom' : (KNOWN_KINDS.find((candidate) => candidate === kind) ?? 'other')
    dropped[known] = (dropped[known] ?? 0) + 1
  }
}

/** The last segment of the type, whatever vocabulary it is from; `null` for a custom one. */
export function factKind(type: string): string | null {
  return type.startsWith('data:') ? null : type.slice(type.search(/[^/#]*$/))
}
