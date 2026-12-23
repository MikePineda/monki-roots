import type { PersonSheet } from './person_sheet'

/** When and where somebody was born, to open the timeline or the map there. */
export interface BirthMoment {
  /** Recorded, never worked out from the family. */
  year: NonNullable<PersonSheet['birth']>['dated']
  countryCode: string | null
}

/** Nothing about the living, also when the snapshot dates them: an address would carry it. */
export function birthMoment({ living, birth }: Pick<PersonSheet, 'living' | 'birth'>): BirthMoment {
  if (living) return { year: null, countryCode: null }
  return { year: birth?.dated ?? null, countryCode: birth?.place?.countryCode ?? null }
}
