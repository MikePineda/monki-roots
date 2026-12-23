import type { HistoryEvent } from '../history/history_event'
import type { Period } from './periods'
import { toScale } from './year_scale'

const EVENTS_NEARBY = 3
/** Farther than this it says nothing about the year. */
const NEARBY_YEARS = 50
const JUMPS = 4

/** What happened around a year: the few nearest events, oldest first. */
export function eventsNear(events: readonly HistoryEvent[], year: number): HistoryEvent[] {
  const distance = (event: HistoryEvent) => Math.abs(toScale(event.year) - toScale(year))
  return events
    .filter((event) => distance(event) <= NEARBY_YEARS)
    .sort((a, b) => distance(a) - distance(b) || a.year - b.year)
    .slice(0, EVENTS_NEARBY)
    .sort((a, b) => a.year - b.year)
}

/**
 * A handful of moments to jump to, spread over the timeline: the event nearest
 * to the middle of each equal part of it, one of the whole world if it has any.
 */
export function momentsToVisit(events: readonly HistoryEvent[], range: Period): HistoryEvent[] {
  const start = toScale(range.from)
  const part = (toScale(range.to) - start) / JUMPS
  return Array.from({ length: JUMPS }, (_, at) => {
    const from = start + at * part
    const offCentre = ({ year }: HistoryEvent) => Math.abs(toScale(year) - from - part / 2)
    const inside = events.filter(({ year }) => toScale(year) >= from && toScale(year) < from + part)
    const known = inside.filter(({ region }) => region === 'world')
    return (known.length > 0 ? known : inside).sort((a, b) => offCentre(a) - offCentre(b)).at(0)
  }).filter((event) => event !== undefined)
}
