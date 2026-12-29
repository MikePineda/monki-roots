/** Of names, one after another: what two or three lines of a side panel hold. */
const MOST_STEPS = 7
const AT_EACH_END = 3

/** The way from somebody to an ancestor: a long one keeps its ends, with "…" between them. */
export function shortenedWay(steps: readonly string[]): string[] {
  if (steps.length <= MOST_STEPS) return [...steps]
  return [...steps.slice(0, AT_EACH_END), '…', ...steps.slice(-AT_EACH_END)]
}
