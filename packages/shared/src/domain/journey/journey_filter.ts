import type { GrandparentBranch } from '../genealogy/ancestor_paths.ts'

/** Whom the journey counts. Both limits can be on at once. */
export interface JourneyFilter {
  /** Only through this grandparent; `null` for everybody. */
  branch: GrandparentBranch | null
  /** From a step on, only those born in a country and their own ancestors. */
  follow: { countryCode: string; from: number } | null
}

export const WHOLE_JOURNEY: JourneyFilter = { branch: null, follow: null }

export function filterKey({ branch, follow }: JourneyFilter): string {
  return [branch, follow?.countryCode, follow?.from].join(' ')
}
