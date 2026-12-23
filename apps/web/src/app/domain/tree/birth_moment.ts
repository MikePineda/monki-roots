import type { PersonSheet } from './person_sheet'

/** When and where somebody was born, to open the timeline or the map there. */
export interface BirthMoment {
  /** Recorded, never worked out from the family. */
  year: NonNullable<PersonSheet['birth']>['dated']
  /** `approximate` when it is only the most likely one. */
  country: { code: string; approximate: boolean } | null
}

/** Nothing about the living, also when the snapshot dates them: an address would carry it. */
export function birthMoment({ living, birth }: Pick<PersonSheet, 'living' | 'birth'>): BirthMoment {
  if (living) return { year: null, country: null }
  const { countryCode, approximate = false } = birth?.place ?? {}
  return {
    year: birth?.dated ?? null,
    country: countryCode ? { code: countryCode.toUpperCase(), approximate } : null,
  }
}
