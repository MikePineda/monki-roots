/**
 * One page of `items` in the order of `compare`, as sorting all of them would give: the
 * `count` of them from position `from`. For a list of which a page is shown and thousands
 * are not: nothing is sorted but the page. What comes before it is put before it and what
 * comes after it after it (a selection, in a pass or two over the list on average), so a
 * page costs the same whatever its number. A page past the end is empty.
 */
export function pageInOrder<T>(
  items: readonly T[],
  from: number,
  count: number,
  compare: (a: T, b: T) => number
): T[] {
  const start = Math.max(0, from)
  const end = Math.min(items.length, start + Math.max(0, count))
  if (start >= end) return []
  const all = [...items]
  if (end < all.length) placeAt(all, end, 0, all.length - 1, compare)
  if (start > 0) placeAt(all, start, 0, end - 1, compare)
  return all.slice(start, end).sort(compare)
}

/**
 * Moves the items between `low` and `high` so that the one at `at` is the one sorting
 * would put there, with nothing that comes after it before it and nothing that comes
 * before it after it.
 */
function placeAt<T>(
  all: T[],
  at: number,
  low: number,
  high: number,
  compare: (a: T, b: T) => number
): void {
  while (low < high) {
    const pivot = middleOf(all[low], all[(low + high) >> 1], all[high], compare)
    let [left, right] = [low, high]
    while (left <= right) {
      while (compare(all[left], pivot) < 0) left++
      while (compare(all[right], pivot) > 0) right--
      if (left > right) break
      ;[all[left], all[right]] = [all[right], all[left]]
      left++
      right--
    }
    if (at <= right) high = right
    else if (at >= left) low = left
    else return
  }
}

/** The one of three that is between the other two: a list already in order is halved too. */
function middleOf<T>(a: T, b: T, c: T, compare: (a: T, b: T) => number): T {
  if (compare(a, b) > 0) [a, b] = [b, a]
  if (compare(b, c) <= 0) return b
  return compare(a, c) > 0 ? a : c
}
