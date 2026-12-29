import { canEndSurname, foldName } from '@monkiroots/shared'

/** More words than a name has, and more letters: what is pasted is cut there before any work. */
const MOST_WORDS = 12
const LONGEST_TEXT = 400

/**
 * The words of a name as they are compared: no case, no accents, no punctuation, one
 * space where there were several. The same folding as the search by name, for what
 * is typed and for what the tree has.
 */
export function nameWords(text: string): string[] {
  const folded = foldName(text.slice(0, LONGEST_TEXT))
  return folded === '' ? [] : folded.split(' ').slice(0, MOST_WORDS)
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
