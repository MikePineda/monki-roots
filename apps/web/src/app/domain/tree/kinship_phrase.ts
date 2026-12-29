import type { GrandparentBranch } from '@monkiroots/shared'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import type { KinshipView } from './kinship_view'
import { branchWord, type ViewerSides } from './branch_words'

/** The sentence of the person page: "Es tu 9.º abuelo por tu abuela materna." */
export function kinshipSentence(
  kinship: KinshipView,
  told: { branch: GrandparentBranch | null; legendary: boolean; sides?: ViewerSides },
  language: Language
): Phrase {
  const { legendary } = told
  // The grandparent as a text calls them: no side that nobody named.
  const branch = told.branch && branchWord(told.branch, told.sides ?? 'recorded')
  const { value, label } = kinship
  if (value.kind === 'self') return { key: 'relation.self', params: {} }
  const tie = tiePhrase(kinship, 'relation', language)
  if (tie !== null) return tie
  if (value.kind === 'ancestor' && value.generations === 2 && branch !== null && !legendary) {
    return { key: `relation.grandparent.${branch}`, params: {} }
  }
  const verb = legendary ? 'wouldBe' : 'is'
  const isFar = value.kind === 'ancestor' && value.generations > 2 && branch !== null
  return {
    key: isFar ? `relation.${verb}Through.${branch}` : `relation.${verb}`,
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
