/** The limits of a text that an import stores: code points, and code units read. */
const MAX_LENGTH = 120
const MAX_READ = 2000

/** Characters without a shape: zero-width ones, and those that turn the order of the text around. */
const INVISIBLE = /(?![\u200C\u200D])[\p{Default_Ignorable_Code_Point}\u061C]/gu
/** The two that some scripts spell with, where they do nothing: at an end, or after a letter of others. */
const IDLE_JOINERS =
  /(?<![\p{L}\p{M}])[\u200C\u200D]+|[\u200C\u200D]+(?![\p{L}\p{M}\u200C\u200D])|(?<=[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}])[\u200C\u200D]+/gu
/** The other ones, such as a line end, are spaces. */
const CONTROLS = /(?!\s)\p{Cc}/gu
/** Halves of a character that a cut left alone. */
const LONE_SURROGATES = /\p{Cs}/gu
/** Words of plain letters, one space between: nothing to do. */
const PLAIN = /^[!-~]+(?: [!-~]+)*$/

/**
 * A name as a page may show it: composed (NFC), single spaces, nothing
 * invisible, at most 120 code points and never cut inside a character. An
 * import does this to titles, not to the parts of a name.
 */
export function shownText(text: string): string {
  if (text.length <= MAX_LENGTH && PLAIN.test(text)) return text
  const start = text.trimStart()
  const isPartlyRead = start.length > MAX_READ
  const clean = start
    .slice(0, MAX_READ)
    .replace(LONE_SURROGATES, '\uFFFD')
    .replace(INVISIBLE, '')
    .replace(IDLE_JOINERS, '')
    .replace(CONTROLS, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
  return !isPartlyRead && clean.length <= MAX_LENGTH ? clean : cut(clean, isPartlyRead)
}

function cut(text: string, isPartlyRead: boolean): string {
  // Made here and not once for all: hardly any tree needs it.
  const segments = new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)
  const characters = Array.from(segments, ({ segment }) => segment)
  // The rest of the last one may be in the part that was not read.
  if (isPartlyRead) characters.pop()
  let length = 0
  const kept: string[] = []
  for (const character of characters) {
    length += [...character].length
    if (length > MAX_LENGTH) break
    kept.push(character)
  }
  // Joined anew: a slice would keep the whole text in memory.
  return kept.join('').trim()
}
