/** Folded words that begin a surname or tie two of its words, and are none on their own. */
const PARTICLES = new Set([
  ...['de', 'del', 'la', 'las', 'el', 'los', 'san', 'santa', 'santo'],
  ...['da', 'das', 'do', 'dos', 'di', 'della', 'lo', 'du', 'des', 'le', 'les', 'saint', 'st'],
  ...['van', 'von', 'der', 'den', 'ten', 'ter', 'zu', 'zum', 'zur', 'af', 'av', 'of', 'the'],
  ...['al', 'ibn', 'ben', 'bin', 'bint', 'ap', 'ab', 'mac', 'mc', 'fitz'],
])
/** What people write between the father's surname and the mother's. */
const CONJUNCTIONS = new Set(['y', 'e', 'i'])

export function isConjunction(foldedWord: string): boolean {
  return CONJUNCTIONS.has(foldedWord)
}

/** Whether a surname can end in this word. */
export function canEndSurname(foldedWord: string): boolean {
  return !PARTICLES.has(foldedWord) && !CONJUNCTIONS.has(foldedWord)
}
