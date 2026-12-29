import { isTellingWord, tellingWords } from './name_words'

/** One way to read a typed full name: where its surnames begin, and where the second does. */
export interface NameReading {
  /** The first surname, as the text it is found by (`firstSurnameKeys`). */
  first: string
  /** The second one; empty when the reading has one surname only. */
  second: string
  /** How many telling words the surnames take: a reading that explains more is a better one. */
  surnameWords: number
}

/**
 * Every way to read the words of a typed name as given names, a first surname and perhaps
 * a second one. Where the surnames begin is not written anywhere: "Ana Lucía" is two given
 * names, "de la Morplington" one surname of three words, and "Wobble de Thorn" one too.
 * Nothing is decided here: whoever has the tree keeps the readings that find somebody.
 * There is always a given name, each surname has a word that tells something, and two
 * readings that differ only in where a particle falls are one.
 */
export function nameReadings(typed: readonly string[]): NameReading[] {
  const readings = new Map<string, NameReading>()
  for (let start = 1; start < typed.length; start++) {
    for (let end = start + 1; end <= typed.length; end++) {
      const [first, second] = [typed.slice(start, end), typed.slice(end)]
      if (!first.some(isTellingWord) || (second.length > 0 && !second.some(isTellingWord))) continue
      const [firstWords, secondWords] = [first, second].map((words) => words.filter(isTellingWord))
      const reading = {
        first: tellingWords(firstWords).join(' '),
        second: secondWords.join(' '),
        surnameWords: firstWords.length + secondWords.length,
      }
      const key = `${reading.first}|${reading.second}`
      if (!readings.has(key)) readings.set(key, reading)
    }
  }
  return [...readings.values()]
}
