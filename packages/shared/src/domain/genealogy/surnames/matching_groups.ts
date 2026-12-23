import { foldText } from '../folded_text.ts'
import { shownText } from './shown_text.ts'
import type { SurnameGroup } from './surname_groups.ts'

/**
 * The groups whose surname contains a text, whatever its case and accents: those
 * that start with it first, and then in their own order. The text is data: no sign
 * in it means anything else. None for a text without anything to look for.
 */
export function matchingGroups(groups: readonly SurnameGroup[], text: string): SurnameGroup[] {
  const wanted = foldText(shownText(text))
  if (wanted === '') return []
  const starting = groups.filter(({ key }) => key.startsWith(wanted))
  const containing = groups.filter(({ key }) => !key.startsWith(wanted) && key.includes(wanted))
  return [...starting, ...containing]
}
