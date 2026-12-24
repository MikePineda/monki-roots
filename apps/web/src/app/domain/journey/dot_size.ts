/** How large the dot of a place is, or how wide a line: one, up to nine, ten or more. */
export function dotSize(count: number): 1 | 2 | 3 {
  return count >= 10 ? 3 : count > 1 ? 2 : 1
}
