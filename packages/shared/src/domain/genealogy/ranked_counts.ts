/** Counts from the largest down; among equals the first key in alphabetical order. */
export function rankedCounts(counts: ReadonlyMap<string, number>): [key: string, count: number][] {
  return [...counts].sort(([a, first], [b, second]) => second - first || compareText(a, b))
}

/** Adds one to the count of a key. */
export function countOne<K>(counts: Map<K, number>, key: K): void {
  counts.set(key, (counts.get(key) ?? 0) + 1)
}

/** By code unit: the same order on every device, whatever its language. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
