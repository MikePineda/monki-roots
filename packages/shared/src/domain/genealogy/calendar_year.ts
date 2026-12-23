/** The last year that a formal date can say, before and after Christ: it has four digits. */
export const LAST_CALENDAR_YEAR = 9999

/**
 * Whether the value is a year that a date of an export can have: whole, from
 * -9999 to 9999. There is no year 0.
 */
export function isCalendarYear(value: unknown): value is number {
  return Number.isInteger(value) && value !== 0 && Math.abs(value as number) <= LAST_CALENDAR_YEAR
}
