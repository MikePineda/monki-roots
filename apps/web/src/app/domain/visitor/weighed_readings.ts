import { nameReadings, type NameReading } from './name_readings'
import { isTellingWord } from './name_words'
import { unexplainedWords } from './unexplained_words'

/** A reading of a typed name with how much of the name it does not explain. */
export interface WeighedReading extends NameReading {
  /** `unexplainedWords`; of a reading that a married name makes unlikely, more than any other. */
  unexplained: number
  /** Read from every word of the name, and not from those before a supported married ending. */
  isOfWholeName: boolean
  /** Whether each surname is written where that of a husband would be (`isAfterOf`). */
  mayBeHusbands: { first: boolean; second: boolean }
}

/**
 * Every reading of a typed name (`nameReadings`) with what it leaves unexplained. Where the
 * tree supports a married name (`marriedReading`), whose ending begins at the word
 * `endingFrom`, the name is hers and what follows her husband's: the readings of the words
 * before it come first. The ending may still be her own second surname, or a part of the
 * first ("Wexby de Thorn"), so those readings stay and weigh more than all the others. No
 * surname begins inside it: his first one is not her father's, nor his second her mother's.
 */
export function weighedReadings(
  words: readonly string[],
  endingFrom: number,
  isSurname: (surname: string) => boolean
): WeighedReading[] {
  const weigh = (of: readonly string[], more = 0): WeighedReading[] =>
    nameReadings(of).map((reading) => ({
      ...reading,
      isOfWholeName: of.length === words.length,
      mayBeHusbands: {
        first: isAfterOf(of, reading.first),
        second: reading.second !== '' && isAfterOf(of, reading.second),
      },
      unexplained: unexplainedWords(of, reading, isSurname) + more,
    }))
  if (endingFrom >= words.length) return weigh(words)
  const beginsInside = ({ first, second, firstFrom }: NameReading) => {
    const before = words.slice(firstFrom, endingFrom).filter(isTellingWord).length
    return before === 0 || (second !== '' && first.split(' ').length > before)
  }
  return [
    ...weigh(words.slice(0, endingFrom)),
    ...weigh(words, weakest(words)).filter((reading) => !beginsInside(reading)),
  ]
}

/** More than any reading of these words can leave unexplained. */
export function weakest(words: readonly string[]): number {
  return words.length + 1
}

/**
 * Whether a surname is written after a "de" that has a surname or a second given name
 * before it: "Carla Wexby de Thorn" and "Ana Lucía de Thorn" may both be married names,
 * also where the tree has no such couple. In "Ana de Thorn" it is read as hers. It counts
 * wherever else the surname stands: in "Carla Thorn de Thorn" nobody can tell the two.
 */
function isAfterOf(words: readonly string[], surname: string): boolean {
  return words.some((word, at) => {
    if (at < 2 || !['de', 'del'].includes(word)) return false
    const after = words.slice(at).filter(isTellingWord).join(' ')
    return `${after} `.startsWith(`${surname} `)
  })
}
