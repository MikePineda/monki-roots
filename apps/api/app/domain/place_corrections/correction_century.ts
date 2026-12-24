/**
 * The century of a signed year as the file of the corrections counts them:
 * `floor(year / 100) + 1`, so 400 to 499 is 5, 0 to 99 is 1, -100 to -1 is 0 and -200 to
 * -101 is -1. Not `centuryOf`, which is what the app shows: there 401 to 500 is 5, and no
 * century is 0.
 */
export function correctionCentury(year: number): number {
  return Math.floor(year / 100) + 1
}

/** Of the years a tree may have, -9999 to 9999. */
export const FIRST_CORRECTION_CENTURY = correctionCentury(-9999)
export const LAST_CORRECTION_CENTURY = correctionCentury(9999)
