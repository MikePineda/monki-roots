import type { PathGrandparent } from '@monkiroots/shared'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { grandparentWord } from './grandparent_word'
import type { KinshipView } from './kinship_view'

/** The grandparent of the viewer somebody is reached through. */
type ComesThrough = Pick<PathGrandparent, 'branch' | 'gender'>

/** The sentence of the person page: "Es tu 9.º abuelo por tu abuela materna." */
export function kinshipSentence(
  kinship: KinshipView,
  { grandparent, legendary }: { grandparent: ComesThrough | null; legendary: boolean },
  language: Language
): Phrase {
  const { value, label } = kinship
  if (value.kind === 'self') return { key: 'relation.self', params: {} }
  const tie = tiePhrase(kinship, 'relation', language)
  if (tie !== null) return tie
  const word = grandparent && grandparentWord(grandparent.branch, grandparent.gender)
  if (value.kind === 'ancestor' && value.generations === 2 && word !== null && !legendary) {
    return { key: `relation.grandparent.${word}`, params: {} }
  }
  const verb = legendary ? 'wouldBe' : 'is'
  const isFar = value.kind === 'ancestor' && value.generations > 2 && word !== null
  return {
    key: isFar ? `relation.${verb}Through.${word}` : `relation.${verb}`,
    params: { kinship: label[language] },
  }
}

/** The same in a few words, for a row: "tu 9.º abuelo". */
export function shortKinship(kinship: KinshipView, language: Language): Phrase {
  if (kinship.value.kind === 'self') return { key: 'relation.short.self', params: {} }
  return (
    tiePhrase(kinship, 'relation.short', language) ?? {
      key: 'relation.short.is',
      params: { kinship: kinship.label[language] },
    }
  )
}

/**
 * Partners, and persons nobody can place. A partner is never called a wife or
 * a husband: the tree has no marriage records.
 */
function tiePhrase({ value, tie }: KinshipView, group: string, language: Language): Phrase | null {
  if (tie !== null) {
    const key = tie.hadChildren ? 'hadChildrenWith' : 'partnerOf'
    return tie.partner === null
      ? { key: `${group}.${key}You`, params: {} }
      : { key: `${group}.${key}`, params: { kinship: tie.partner[language] } }
  }
  return value.kind === 'unrelated' ? { key: `${group}.none`, params: {} } : null
}
