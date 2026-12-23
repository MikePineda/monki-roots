import type { Person } from '@monkiroots/shared'
import { shortTexts } from '#domain/tree_import/short_texts'

export type PersonDetails = Required<Pick<Person, 'titles' | 'occupations' | 'otherNames'>>

const MAX_TITLES = 5
const MAX_OCCUPATIONS = 5
/** Most of these are long and unlike any other, so they weigh the most when served. */
const MAX_OTHER_NAMES = 3

/** The three lists of a person as they are stored, whatever kind of file they come from. */
export function storedDetails(
  lists: Record<keyof PersonDetails, readonly unknown[]>,
  displayName: string
): PersonDetails {
  return {
    titles: shortTexts(lists.titles, { max: MAX_TITLES }),
    occupations: shortTexts(lists.occupations, { max: MAX_OCCUPATIONS }),
    otherNames: shortTexts(lists.otherNames, { max: MAX_OTHER_NAMES, except: displayName }),
  }
}
