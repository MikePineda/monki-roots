import type { Gender } from '@monkiroots/shared'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { shortKinship } from './kinship_phrase'
import type { KinshipView } from './kinship_view'

export type FamilyGroup = 'parents' | 'coParents' | 'children'

/** They descend from somebody in common, or the viewer is one of the couple. */
export function isOfTheViewer(kinship: KinshipView | undefined): kinship is KinshipView {
  return kinship !== undefined && kinship.tie === null && kinship.value.kind !== 'unrelated'
}

/**
 * What somebody in the family of a person is, in two or three words: to the viewer when they
 * are related ("tu papá"), to that person otherwise ("su papá", "tuvieron hijos").
 */
export function familyWord(
  group: FamilyGroup,
  { gender, kinship, note }: { gender: Gender; kinship?: KinshipView; note?: string },
  language: Language
): Phrase {
  if (note !== undefined) return { key: note, params: {} }
  if (isOfTheViewer(kinship)) return shortKinship(kinship, language)
  if (group === 'coParents') return { key: 'person.word.coParent', params: {} }
  const role = group === 'parents' ? 'parent' : 'child'
  return { key: `person.word.${role}.${gender}`, params: {} }
}
