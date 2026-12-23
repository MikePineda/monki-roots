/** The marks that Latin, Greek and Cyrillic letters carry. Other scripts spell with theirs. */
const ACCENTS = /[\u0300-\u036f]/g
/** Words of plain letters, one space between: most texts, for which only the case is left to do. */
const PLAIN = /^[!-~]+(?: [!-~]+)*$/

/**
 * The form in which names, titles and occupations are compared: no case, no
 * accents and single spaces. Never shown to anybody.
 */
export function foldText(text: string): string {
  if (PLAIN.test(text)) return text.toLowerCase()
  const bare = text.normalize('NFD').replace(ACCENTS, '')
  return bare.toLowerCase().trim().replace(/\s+/g, ' ')
}
