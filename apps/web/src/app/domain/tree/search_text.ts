/** Nobody has a longer name, and anything can be pasted. */
const LONGEST = 100

/** A search text as it is asked and remembered. */
export function readSearchText(text: unknown): string {
  return typeof text === 'string' ? text.slice(0, LONGEST).trim() : ''
}
