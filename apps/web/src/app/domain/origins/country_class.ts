/** How strongly a country is shaded, faintest first. */
export type CountryClass = 1 | 2 | 3 | 4

/**
 * Where each class begins. Ten times the one before: in a real tree one country has
 * thousands of births and most have a handful, so equal steps would shade one country
 * and leave the others alike.
 */
export const CLASS_STARTS = [1, 10, 100, 1000] as const

/** `null` for a country without ancestors. */
export function countryClass(count: number): CountryClass | null {
  const reached = CLASS_STARTS.filter((start) => count >= start).length
  return reached === 0 ? null : (reached as CountryClass)
}

/** The counts of a class, both ends included; the last one has no end. */
export function classRange(step: CountryClass): { from: number; to: number | null } {
  const next = CLASS_STARTS.at(step)
  return { from: CLASS_STARTS[step - 1], to: next === undefined ? null : next - 1 }
}

/** The width of the line of a move: the last two classes are one. */
export type MoveClass = 1 | 2 | 3

export function moveClass(count: number): MoveClass {
  return Math.min(3, countryClass(count) ?? 1) as MoveClass
}
