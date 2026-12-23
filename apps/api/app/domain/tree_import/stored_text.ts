const MAX_LENGTH = 120

/**
 * All that is read of a text, in code units: more than enough for `MAX_LENGTH`
 * characters. A file may hold a text of many megabytes.
 */
const MAX_READ = 2000

/** They change the order in which the text around them is shown. */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g
/** The other ones, such as a line end, are spaces. */
const CONTROLS = /(?!\s)\p{Cc}/gu

/** What a reader takes for one character may be several: a letter and its accent. */
const CHARACTERS = new Intl.Segmenter('en', { granularity: 'grapheme' })

/**
 * A text as it is stored: composed (NFC), single spaces, nothing invisible, at
 * most 120 code points and never cut inside a character.
 */
export function storedText(text: string): string {
  const start = text.trimStart()
  const isPartlyRead = start.length > MAX_READ
  const clean = start
    .slice(0, MAX_READ)
    .toWellFormed()
    .replace(BIDI_CONTROLS, '')
    .replace(CONTROLS, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
  if (!isPartlyRead && clean.length <= MAX_LENGTH) return clean.trim()

  const characters = Array.from(CHARACTERS.segment(clean), ({ segment }) => segment)
  // The rest of the last one may be in the part that was not read.
  if (isPartlyRead) characters.pop()
  let length = 0
  const kept = characters.filter((character) => (length += [...character].length) <= MAX_LENGTH)
  // Joined anew: a slice would keep the whole text in memory.
  return kept.join('').trim()
}
