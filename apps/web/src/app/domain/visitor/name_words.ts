import { canEndSurname, foldName } from '@monkiroots/shared'
import { MOST_TYPED_WORDS, typedNameRead } from './typed_name'

/**
 * The words of a name as they are compared: no case, no accents, no punctuation, one
 * space where there were several. The same folding as the search by name, for what
 * is typed and for what the tree has. What is pasted is cut before any work: at the
 * letters of `typedNameRead`, then at `MOST_TYPED_WORDS`.
 */
export function nameWords(text: string): string[] {
  const folded = foldName(typedNameRead(text))
  return folded === '' ? [] : folded.split(' ').slice(0, MOST_TYPED_WORDS)
}

/**
 * The words that tell one name from another: not the particles ("de", "del", "de la",
 * "van der") nor what ties two surnames ("y"). A name that is made of such words only
 * ("Ben", "Santo") keeps them: it has no others to tell it by.
 */
export function tellingWords(words: readonly string[]): string[] {
  const telling = words.filter(canEndSurname)
  return telling.length > 0 ? telling : [...words]
}

/** Whether a word tells something: a particle that is typed and not found is no difference. */
export function isTellingWord(word: string): boolean {
  return canEndSurname(word)
}
