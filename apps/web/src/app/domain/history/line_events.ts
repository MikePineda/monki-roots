import type { HistoryEvent, HistoryRegion } from './history_event'

/** Rows between two events, so that the family stays the story. */
const ROWS_PER_EVENT = 3

/** What the choice needs to know about each person of a line. */
export interface DatedPlace {
  year: number | null
  /** Where the person was born; `null` when nobody knows. */
  region: HistoryRegion | null
}

/**
 * The event to tell just before each person of a line that goes back in time,
 * or `null`. An event falls strictly between the years of that person and of
 * the one before. The regions of the two come first; world events fill the
 * space that is left, and events of other regions are never used.
 */
export function lineEvents(
  line: readonly DatedPlace[],
  events: readonly HistoryEvent[]
): (HistoryEvent | null)[] {
  const chosen = line.map((): HistoryEvent | null => null)
  const used = new Set<string>()
  const hasSpace = (row: number) =>
    chosen.slice(Math.max(0, row - ROWS_PER_EVENT + 1), row + ROWS_PER_EVENT).every((e) => !e)

  const place = (regionsOf: (row: number) => readonly (HistoryRegion | null)[]) => {
    for (let row = 1; row < line.length; row++) {
      const later = line[row - 1].year
      const earlier = line[row].year
      if (later === null || earlier === null || !hasSpace(row)) continue
      const regions = regionsOf(row)
      const middle = (earlier + later) / 2
      const [event] = events
        .filter(({ year }) => earlier < year && year < later)
        .filter(({ id, region }) => regions.includes(region) && !used.has(id))
        // Far from both persons, so it is clearly between them.
        .sort((a, b) => Math.abs(a.year - middle) - Math.abs(b.year - middle))
      if (event === undefined) continue
      chosen[row] = event
      used.add(event.id)
    }
  }
  place((row) => [line[row - 1].region, line[row].region])
  place(() => ['world'])
  return chosen
}
