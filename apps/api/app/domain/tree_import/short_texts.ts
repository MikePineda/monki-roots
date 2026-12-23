import { foldText } from '@monkiroots/shared'

const MAX_LENGTH = 120
const MAX_TEXTS = 5

/**
 * The texts as they are stored: single spaces, at most 120 characters each, no
 * two alike but for case and accents, five at most. What equals `except` is
 * left out too.
 */
export function shortTexts(values: readonly unknown[], except = ''): string[] {
  const seen = new Set([foldText(shorten(except))])
  const texts: string[] = []
  for (const value of values) {
    if (texts.length === MAX_TEXTS) break
    const text = typeof value === 'string' ? shorten(value) : ''
    const folded = foldText(text)
    if (folded === '' || seen.has(folded)) continue
    seen.add(folded)
    texts.push(text)
  }
  return texts
}

/** Counts whole characters, so none is cut in half. */
function shorten(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  return clean.length <= MAX_LENGTH ? clean : [...clean].slice(0, MAX_LENGTH).join('').trimEnd()
}
