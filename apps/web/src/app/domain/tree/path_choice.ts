/**
 * Which of several paths is open, in the address: `?path=2` for the second,
 * `?path=0` for none. Anything else opens the first, the shortest.
 */
export function readPathChoice(path: unknown, count: number): number | null {
  if (path === '0') return null
  const chosen = typeof path === 'string' && /^\d{1,2}$/.test(path) ? Number(path) - 1 : 0
  return chosen < count ? chosen : 0
}

export function pathChoiceQuery(choice: number | null): { path: number | null } {
  return { path: choice === 0 ? null : choice === null ? 0 : choice + 1 }
}
