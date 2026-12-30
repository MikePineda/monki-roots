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
  if (year === null || (written !== null && isPlainlyOneDate(written))) return null
  const formal = written === null ? null : written.trim()
  if (formal !== null && FORMAL_STARTS.includes(formal.charAt(0))) {
    if (formal.endsWith('/')) return 'after'
    return formal.startsWith('/') || formal.startsWith('A/') ? 'before' : null
  }
  const text = original ?? ''
  if (isWrittenAsBefore(text)) return 'before'
  return isWrittenAsAfter(text) ? 'after' : null
}

const PLUS = 43
const MINUS = 45
const ZERO = 48
const NINE = 57

/**
 * Whether a formal date has no side open, by its two ends alone: `+1700`, `+1700/+1710`.
 * A tree has two hundred thousand dates and nearly all are like that. False decides nothing.
 */
function isPlainlyOneDate(formal: string): boolean {
  const first = formal.charCodeAt(0)
  const last = formal.charCodeAt(formal.length - 1)
  return (first === PLUS || first === MINUS) && last >= ZERO && last <= NINE
}
