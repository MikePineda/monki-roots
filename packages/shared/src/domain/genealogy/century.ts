/**
 * The century of a signed year, signed too: 1801 to 1900 is 19, the year 1 is
 * in 1, 1 to 100 BCE is -1. Like the years, centuries have no 0.
 */
export function centuryOf(year: number): number {
  return year > 0 ? Math.ceil(year / 100) : Math.floor(year / 100)
}
