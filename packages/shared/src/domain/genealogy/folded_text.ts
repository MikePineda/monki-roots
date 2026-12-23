/** The marks that Latin, Greek and Cyrillic letters carry. Other scripts spell with theirs. */
const ACCENTS = /[\u0300-\u036f]/g
/** Most texts have no accents, and taking them apart is the slow part. */
const PLAIN = /^[ -~]*$/

/**
 * The form in which names, titles and occupations are compared: no case, no
 * accents and single spaces. Never shown to anybody.
 */
export function foldText(text: string): string {
  const bare = PLAIN.test(text) ? text : text.normalize('NFD').replace(ACCENTS, '')
  return bare.toLowerCase().trim().replace(/\s+/g, ' ')
}
