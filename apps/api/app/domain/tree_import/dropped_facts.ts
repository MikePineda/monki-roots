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

export function countDroppedFact(kind: string | null, dropped: DroppedFacts): void {
  const known =
    kind === null ? 'custom' : (KNOWN_KINDS.find((candidate) => candidate === kind) ?? 'other')
  dropped[known] = (dropped[known] ?? 0) + 1
}
