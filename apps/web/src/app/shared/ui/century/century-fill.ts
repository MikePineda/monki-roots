/** Steps of the century ramp, oldest first. */
export type CenturyStep = 1 | 2 | 3 | 4 | 5 | 6

/** The fill of each step: older is closer to the page. */
export const CENTURY_FILLS: Record<CenturyStep, string> = {
  1: 'bg-century-1',
  2: 'bg-century-2',
  3: 'bg-century-3',
  4: 'bg-century-4',
  5: 'bg-century-5',
  6: 'bg-century-6',
}
