import { isTellingWord, tellingWords } from './name_words'

/** What a married name begins with: "de", and "del" where the surname has an article. */
const OF = ['de', 'del']

/** A typed full name read as a woman's own name and the surname of her husband after it. */
export interface MarriedName {
  /** The words before the ending: her given names and her own surnames. */
  own: readonly string[]
  /** The surname of the ending, as the text a first surname is found by (`firstSurnameKeys`). */
  husband: string
}

/**
 * A typed full name as a married one, where it can be read so: the last "de" that has a
 * surname after it and a given name and a surname before it. Who writes "Carla Wexby de
 * Thorn" may be Carla Wexby, married to somebody called Thorn.
 *
 * It is a way to read the words and says nothing by itself: in the same language "de la
 * Morplington" and "del Rivenlow" are surnames, and "de Jesús" and "de los Ángeles" the
 * end of a given name, far more often than any is a married name. Only the tree can
 * support this reading (`marriedReading`); nobody is found or left out by it alone.
 * `null` for a name that cannot be read so.
 */
export function marriedName(words: readonly string[]): MarriedName | null {
  for (let at = words.length - 2; at >= 2; at--) {
    const after = words.slice(at + 1).filter(isTellingWord)
    if (OF.includes(words[at]) && after.length > 0) {
      return { own: words.slice(0, at), husband: tellingWords(after).join(' ') }
    }
  }
  return null
}
