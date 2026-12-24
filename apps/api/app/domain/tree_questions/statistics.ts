export interface Statistics {
  /** How many had a value: the rest are not in the numbers below. */
  known: number
  min: number
  median: number
  max: number
}

/** `null` for no values at all. */
export function statisticsOf(values: readonly number[]): Statistics | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  const median =
    sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
  return { known: sorted.length, min: sorted[0], median, max: sorted[sorted.length - 1] }
}
