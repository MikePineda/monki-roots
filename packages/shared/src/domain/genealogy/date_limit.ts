import type { LifeEvent } from './tree_graph.ts'
import { isWrittenAsAfter, isWrittenAsBefore } from './written_doubt.ts'

/** What a date with an open side tells: only what the event came `before`, or `after`. */
export type DateLimit = 'before' | 'after'

/** How a formal date begins. Any other text is not one, and its year came from the original. */
const FORMAL_STARTS = ['+', '-', '/', 'A']

/**
 * Whether the year of an event is only a limit: "before 1700" (`/+1700`) or "after 1700"
 * (`+1700/`). `null` for a date, also an "about" one or a range with both ends. Its text is
 * asked only when there is no formal date, as for the year itself.
 */
export function dateLimit({ year, formal: written, original }: LifeEvent): DateLimit | null {
  if (year === null) return null
  const formal = written === null ? null : written.trim()
  // A tree has two hundred thousand dates, so the formal one is looked at and not parsed.
  if (formal !== null && FORMAL_STARTS.includes(formal.charAt(0))) {
    if (formal.endsWith('/')) return 'after'
    return formal.startsWith('/') || formal.startsWith('A/') ? 'before' : null
  }
  const text = original ?? ''
  if (isWrittenAsBefore(text)) return 'before'
  return isWrittenAsAfter(text) ? 'after' : null
}
