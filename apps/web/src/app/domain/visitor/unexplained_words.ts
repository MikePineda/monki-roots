import type { NameReading } from './name_readings'
import { isTellingWord } from './name_words'

/**
 * How many words of a typed name a reading of it leaves unexplained by the tree: those of
 * a surname that nobody of the tree has, and a surname of the tree taken for a given name.
 * With 0 every word is what it is read as. Of two readings the one that leaves fewer is
 * the likelier: in "José Luis de Jesús Wexby", where nobody is called de Jesús, "de Jesús"
 * is the end of a given name and Wexby the father's surname, not the mother's.
 */
export function unexplainedWords(
  words: readonly string[],
  { first, second, firstFrom }: NameReading,
  isSurname: (surname: string) => boolean
): number {
  const unknown = (surname: string) =>
    surname === '' || isSurname(surname) ? 0 : surname.split(' ').length
  const taken = words.slice(1, firstFrom).filter((word) => isTellingWord(word) && isSurname(word))
  return unknown(first) + unknown(second) + taken.length
}
