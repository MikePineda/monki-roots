/** As astronomers count them: 1 is the brightest. */
export const MAGNITUDES = [1, 2, 3, 4, 5] as const
export type StarMagnitude = (typeof MAGNITUDES)[number]

/** The last generation of each magnitude but the faintest: grandparents, great-great-grandparents… */
const LAST_GENERATION = [2, 4, 6, 10]

/** Nearness is all that makes a star bright. */
export function starMagnitude(generation: number): StarMagnitude {
  const at = LAST_GENERATION.findIndex((last) => generation <= last)
  return MAGNITUDES[at === -1 ? MAGNITUDES.length - 1 : at]
}
