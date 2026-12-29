/**
 * The first `count` of `items` in the order of `compare`, as sorting all of them would
 * give: for a list of which a page is shown and thousands are not. One pass, and a
 * comparison for most of them.
 */
export function firstInOrder<T>(
  items: readonly T[],
  count: number,
  compare: (a: T, b: T) => number
): T[] {
  if (count <= 0) return []
  if (items.length <= count) return [...items].sort(compare)
  const first: T[] = []
  for (const item of items) {
    if (first.length === count && compare(item, first[count - 1]) >= 0) continue
    let at = first.length === count ? count - 1 : first.length
    if (first.length < count) first.push(item)
    for (; at > 0 && compare(item, first[at - 1]) < 0; at--) first[at] = first[at - 1]
    first[at] = item
  }
  return first
}
