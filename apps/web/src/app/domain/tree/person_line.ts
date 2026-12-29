import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { lifespanPhrase } from '../thread/lifespan_phrase'
import { shortKinship } from './kinship_phrase'
import { namePlaceholderKey } from './name_placeholder'
import type { KinshipView } from './kinship_view'
import type { PersonBrief } from './person_brief'
import type { WrittenPlace } from './written_place'

/** One person of a list, ready to be shown. */
export interface PersonLine {
  id: string
  /** Empty when the server hides it, or nobody wrote one. */
  name: string
  /** The key of what stands in the place of an empty name. */
  placeholder: string
  living: boolean
  /** Years and what they are to the viewer; a living person without dates has no years. */
  details: Phrase[]
  birthPlace: WrittenPlace | null
  legendary: boolean
}

export function personLine(
  person: PersonBrief,
  language: Language,
  kinship?: KinshipView
): PersonLine {
  const legendary = person.reliability === 'legendary'
  return {
    id: person.id,
    name: person.name.trim(),
    placeholder: namePlaceholderKey(person),
    living: person.living,
    details: [
      ...personYears(person, language),
      ...(kinship ? [shortKinship(kinship, language)] : []),
      ...(legendary ? [{ key: 'person.legendary', params: {} }] : []),
    ],
    birthPlace: person.birthPlace,
    legendary,
  }
}

/**
 * "1688–1751". About a living person it says what the tree carries and never
 * an estimate worked out from their family.
 */
export function personYears(
  person: Pick<PersonBrief, 'birth' | 'death' | 'year' | 'living'>,
  language: Language
): Phrase[] {
  if (!person.living) return [lifespanPhrase(person, language)]
  return person.birth === null ? [] : [lifespanPhrase({ ...person, year: null }, language)]
}
