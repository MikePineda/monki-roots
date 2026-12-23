/** The item that sorting would put first, without sorting; `null` when there is none. */
export function firstInOrder<T>(items: Iterable<T>, compare: (a: T, b: T) => number): T | null {
  let first: T | null = null
  for (const item of items) if (first === null || compare(item, first) < 0) first = item
  return first
}
