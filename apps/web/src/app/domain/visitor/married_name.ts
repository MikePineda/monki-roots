import { isTellingWord, tellingWords } from './name_words'

/** What a married name begins with: "de", and "del" where the surname has an article. */
const OF = ['de', 'del']

/** A typed full name read as a woman's own name and the surname of her husband after it. */
export interface MarriedName {
  /** The words before the ending: her given names and her own surnames. */
  own: readonly string[]
  /** The surname or surnames of the ending, as their telling words. */
  husband: string
}

/**
 * Every way to read a typed full name as a married one: each "de" that has a surname
 * after it and a given name and a surname before it may be where the ending begins. Who
 * writes "Carla Wexby de Thorn" may be Carla Wexby, married to somebody called Thorn; and
 * in "Carla Wexby de Montes de Oca" it is the first "de" that says so, not the last.
 *
 * These are ways to read the words and say nothing by themselves: in the same language
 * "de la Morplington" and "del Rivenlow" are surnames, and "de Jesús" and "de los Ángeles"
 * the end of a given name, far more often than any is a married name. Only the tree can
 * support such a reading (`marriedReading`); nobody is found or left out by it alone.
 */
export function marriedNames(words: readonly string[]): MarriedName[] {
  const names: MarriedName[] = []
  for (let at = 2; at < words.length - 1; at++) {
    const after = words.slice(at + 1).filter(isTellingWord)
    if (OF.includes(words[at]) && after.length > 0) {
      names.push({ own: words.slice(0, at), husband: tellingWords(after).join(' ') })
    }
  }
  return names
}
