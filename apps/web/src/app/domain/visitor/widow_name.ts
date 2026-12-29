import { isTellingWord } from './name_words'

/** "Widow", whole and as it is shortened. */
const WIDOW = ['viuda', 'vda']
const OF = ['de', 'del']

/**
 * The words of a typed name without "viuda de" and the surname after it. Unlike a plain
 * "de", which begins many a surname of one's own (`marriedNames`), this ending says itself
 * whose surname follows: a husband's, whatever the tree knows of him. The words come back
 * as they are when there is no such ending, and where "Viuda" is the surname ("de la Viuda").
 */
export function withoutWidowhood(words: readonly string[]): readonly string[] {
  const at = words.findIndex(
    (word, position) =>
      position > 0 &&
      WIDOW.includes(word) &&
      isTellingWord(words[position - 1]) &&
      OF.includes(words[position + 1]) &&
      words.slice(position + 2).some(isTellingWord)
  )
  return at === -1 ? words : words.slice(0, at)
}
