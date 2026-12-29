import { nameWords, tellingWords } from '../visitor/name_words'

/** The words of a name as it is written, without what stands between them. */
const WORDS = /[\p{L}\p{M}\p{N}'’]+/gu

/**
 * Where a name of the tree has the words that somebody typed, whatever their case, accents
 * or order: `[start, end]` of each. The particles ("de", "van der") are no match by
 * themselves. It explains a suggestion and decides nothing.
 */
export function matchedWords(name: string, typed: string): [start: number, end: number][] {
  const looked = new Set(tellingWords(nameWords(typed)))
  return [...name.matchAll(WORDS)]
    .filter(([word]) => nameWords(word).some((one) => looked.has(one)))
    .map(({ 0: word, index }) => [index, index + word.length])
}
