import { foldText } from '@monkiroots/shared'
import { storedText } from '#domain/tree_import/stored_text'

export interface ShortTextOptions {
  /** How many are kept, the first ones. */
  max: number
  /** Left out, like whatever differs from it only in case and accents. */
  except?: string
}

/** The texts as they are stored, no two alike but for case and accents. */
export function shortTexts(
  values: readonly unknown[],
  { max, except = '' }: ShortTextOptions
): string[] {
  const seen = new Set([foldText(storedText(except))])
  const texts: string[] = []
  for (const value of values) {
    if (texts.length === max) break
    const text = typeof value === 'string' ? storedText(value) : ''
    const folded = foldText(text)
    if (folded === '' || seen.has(folded)) continue
    seen.add(folded)
    texts.push(text)
  }
  return texts
}
