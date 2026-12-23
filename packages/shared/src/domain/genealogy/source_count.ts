/** Far more than any person has, and small enough to count with. */
export const MAX_SOURCE_COUNT = 1_000_000

/** Whether the value can be how many sources a person has. */
export function isSourceCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_SOURCE_COUNT
}
