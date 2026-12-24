import { landOfPoint } from './land_of_a_point.ts'
import type { LateLand } from './land_of_a_point.ts'
import { latestYear } from './latest_year.ts'
import type { LifeEvent, Place } from './tree_graph.ts'

/**
 * North, Central and South America and the Caribbean: region 019 of the United Nations
 * M49 standard, without Greenland, where Norse settlers lived from the 980s.
 */
const AMERICAS = (
  'BM CA PM US ' +
  'BZ CR GT HN MX NI PA SV ' +
  'AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI ' +
  'AR BO BR BV CL CO EC FK GF GS GY PE PY SR UY VE'
).split(' ')

/**
 * The first year in which the records of the old world could place somebody in a land of
 * today: the voyages of Columbus (1492), Janszoon (1606) and Tasman (1642). A land that is
 * not here is right at any year.
 */
const FIRST_YEARS: Record<LateLand, number> = {
  americas: 1492,
  australia: 1606,
  new_zealand: 1642,
}

const LANDS: ReadonlyMap<string, LateLand> = new Map([
  ...AMERICAS.map((code) => [code, 'americas'] as const),
  ['AU', 'australia'],
  ['NZ', 'new_zealand'],
])

/**
 * Whether an event was placed in a land that the records reached later. It does not say
 * why: most are a namesake on another continent, and some are true. The country decides,
 * and the point only when there is no country. An event is judged by the last year it may
 * have happened, and not at all without a year.
 */
export function isOutOfItsTime(
  place: Pick<Place, 'countryCode' | 'lat' | 'lng'>,
  event: LifeEvent
): boolean {
  const land = landOf(place)
  // The year alone settles nearly all of them, without reading the date again.
  if (land === null || event.year === null || event.year >= FIRST_YEARS[land]) return false
  return latestYear(event)! < FIRST_YEARS[land]
}

function landOf({
  countryCode,
  lat,
  lng,
}: Pick<Place, 'countryCode' | 'lat' | 'lng'>): LateLand | null {
  if (countryCode !== null) return LANDS.get(countryCode.toUpperCase()) ?? null
  return lat === null || lng === null ? null : landOfPoint({ lat, lng })
}
