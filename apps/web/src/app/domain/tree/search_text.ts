/** Nobody has a longer name, and an address can say anything. */
const LONGEST = 100

/** A search text as it is asked and written in the address. */
export function readSearchText(text: unknown): string {
  return typeof text === 'string' ? text.slice(0, LONGEST).trim() : ''
}
