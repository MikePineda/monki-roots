import type { SurnameLevel } from '../surnames/surname_order'

/** The lists a card has room for, up to 16: more names in one image nobody reads. */
export const CARD_SURNAME_LEVELS = [1, 2, 3, 4] as const satisfies readonly SurnameLevel[]

/** What the page shows, or the most that a card has room for. */
export function cardSurnameLevel(level: SurnameLevel): SurnameLevel {
  return Math.min(level, CARD_SURNAME_LEVELS.length) as SurnameLevel
}
