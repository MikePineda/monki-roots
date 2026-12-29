import type { PhraseTexts } from '../../core/i18n/phrase_texts'
import { namelessKey } from '../../domain/tree/nameless_key'
import type { PersonRef } from '../../domain/tree/person_ref'

/**
 * The persons of the tree that a viewer it does not have descends from, as a sentence
 * names them: one, or the two of a couple, in the words for a name that the tree hides or never had.
 * `null` for a viewer of the tree, who has none.
 */
export function ancestorNames(
  ancestors: readonly Pick<PersonRef, 'name' | 'living'>[],
  texts: Pick<PhraseTexts, 'key'>
): string | null {
  if (ancestors.length === 0) return null
  const [first, second] = ancestors.map(
    (person) => person.name.trim() || texts.key(namelessKey(person))
  )
  return second === undefined ? first : texts.key('viewer.both', { first, second })
}
