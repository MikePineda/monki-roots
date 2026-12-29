/** Marks that turn the direction of the text around them: they can disguise what is read. */
const DIRECTION_MARKS = /[\u202A-\u202E\u2066-\u2069]/g
/** Every control character. A line is cleaned alone, so none of these is its end. */
const CONTROLS = /\p{Cc}/gu
const SPACES = /[ \u00A0]+/g

/**
 * What somebody typed, as plain text and nothing else: no `<` or `>`, so that nothing
 * kept can ever be read as markup; no control character, so that a terminal that
 * prints it obeys nothing; one space where there were several, and none around it.
 * With `lines`, the ends of lines stay, two in a row at most. `null` for what is not
 * a text or has more than `max` characters once it is clean; an empty text is `''`.
 */
export function plainText(value: unknown, max: number, lines = false): string | null {
  // Before any work: a clean text is never longer than what was typed.
  if (typeof value !== 'string' || value.length > max * 8) return null
  const cleaned = value
    .normalize('NFC')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .split('\n')
    .map((line) =>
      line
        .replaceAll('\t', ' ')
        .replace(CONTROLS, '')
        .replace(DIRECTION_MARKS, '')
        .replaceAll('<', '')
        .replaceAll('>', '')
        .replace(SPACES, ' ')
        .trim()
    )
  const text = lines
    ? cleaned
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : cleaned.filter((line) => line !== '').join(' ')
  return [...text].length > max ? null : text
}
