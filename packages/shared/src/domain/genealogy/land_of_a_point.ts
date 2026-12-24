import type { Coordinates } from '../places/place_country.ts'

/** The lands of `out_of_its_time.ts`. */
export type LateLand = 'americas' | 'australia' | 'new_zealand'

type Box = readonly [south: number, north: number, west: number, east: number]

/**
 * Coarse on purpose: each box ends in the sea or short of a land that is not judged, and a
 * few islands where hardly anybody was born are in none.
 */
const BOXES: readonly (readonly [LateLand, Box])[] = [
  // South America from the Galápagos to Fernando de Noronha, west of Cape Verde.
  ['americas', [-60, 6, -92, -32]],
  // Central and North America, the Caribbean and Newfoundland, west of the Azores.
  ['americas', [6, 51, -130, -52]],
  // Labrador, the south of Alaska and the Aleutians, on both sides of the 180th meridian.
  ['americas', [51, 58, -180, -52]],
  ['americas', [51, 53.5, 172, 180]],
  // The north, between Siberia and Greenland, whose western tip is at 73° W.
  ['americas', [58, 72, -168.5, -60]],
  ['americas', [62.9, 63.9, -172, -168.5]],
  ['americas', [72, 84, -141, -75]],
  // Hawaii and Easter Island, which are of countries of the Americas.
  ['americas', [18, 23, -161, -154]],
  ['americas', [-28, -26, -110, -105]],
  // Australia with Tasmania, and Cape York apart, to leave out Timor and New Guinea.
  ['australia', [-44, -11.05, 112, 146]],
  ['australia', [-44, -12, 146, 154]],
  ['australia', [-11.05, -10, 141.5, 143.5]],
  ['new_zealand', [-48, -34, 166, 179]],
  // The Chatham Islands.
  ['new_zealand', [-45, -43, -178, -175]],
]

/** The land reached late in which a point lies, in degrees; `null` for the rest of the world. */
export function landOfPoint({ lat, lng }: Coordinates): LateLand | null {
  const found = BOXES.find(
    ([, [south, north, west, east]]) => lat >= south && lat <= north && lng >= west && lng <= east
  )
  return found?.[0] ?? null
}
