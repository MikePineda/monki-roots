import { plainText } from '@monkiroots/shared'

/**
 * How many characters a note has for the server, which counts it once it is clean
 * (`plainText`): spaces around it and what nobody sees are none.
 */
export function noteLength(text: string): number {
  return [...(plainText(text, Infinity, true) ?? '')].length
}
