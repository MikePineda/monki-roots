/** Number of the calendar day where the reader is, whatever the time zone. */
export function calendarDay(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
}

export interface FactTurn {
  /** From `calendarDay`. */
  day: number
  /** Version of the tree: another one starts somewhere else. */
  version: string
  /** How many times "another fact" was asked for. */
  turn: number
}

/**
 * The fact to show. The same day and version always give the same one, the
 * next day gives another, and each turn moves on, so none comes back before
 * all were shown.
 */
export function factOfTheDay<T>(facts: readonly T[], { day, version, turn }: FactTurn): T | null {
  if (facts.length === 0) return null
  return facts[(day + hash(version) + turn) % facts.length]
}

function hash(text: string): number {
  let value = 0
  for (const character of text) value = (value * 31 + character.codePointAt(0)!) % 1_000_003
  return value
}
