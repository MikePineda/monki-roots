import { foldName } from './folded_name'

/** From one index of the name up to, and not including, another. */
type Letters = readonly [start: number, end: number]

/**
 * Where the letters somebody typed are in a name, as the search compares them: without
 * accents or case, each word on its own, at the beginning of a word before the inside of one.
 */
export function foundLetters(name: string, text: string): Letters[] {
  const { folded, spans } = foldedLetters(name)
  return foldName(text)
    .split(' ')
    .filter((word) => word !== '')
    .flatMap((word) => {
      const starts = startsOf(folded, word)
      const begins = starts.filter((at) => at === 0 || folded[at - 1] === ' ')
      return (begins.length > 0 ? begins : starts).map((at): Letters => [
        spans[at][0],
        spans[at + word.length - 1][1],
      ])
    })
    .sort((a, b) => a[0] - b[0])
}

/** The folded name, and for each of its letters the ones of the name it comes from. */
function foldedLetters(name: string): { folded: string; spans: Letters[] } {
  let folded = ''
  const spans: Letters[] = []
  let at = 0
  // A letter with the accents that follow it.
  for (const [written] of name.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    for (const letter of foldName(written) || ' ') {
      folded += letter
      spans.push([at, at + written.length])
    }
    at += written.length
  }
  return { folded, spans }
}

function startsOf(folded: string, word: string): number[] {
  const starts: number[] = []
  for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
    starts.push(at)
  }
  return starts
}
