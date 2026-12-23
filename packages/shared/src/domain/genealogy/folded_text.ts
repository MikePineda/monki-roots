/** The marks that Latin, Greek and Cyrillic letters carry. Other scripts spell with theirs. */
const ACCENTS = /[\u0300-\u036f]/g

/**
 * The form in which names, titles and occupations are compared: no case, no
 * accents and single spaces. Never shown to anybody.
 */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(ACCENTS, '').toLowerCase().trim().replace(/\s+/g, ' ')
}
