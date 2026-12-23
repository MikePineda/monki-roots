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
const FIRST_YEARS: ReadonlyMap<string, number> = new Map([
  ...AMERICAS.map((code) => [code, 1492] as const),
  ['AU', 1606],
  ['NZ', 1642],
])

/**
 * Whether an event was placed in a land before the records could reach it: its place was
 * then taken for a namesake on another continent. Years are signed, and an event without
 * one is not judged.
 */
export function isOutOfItsTime(countryCode: string | null, year: number | null): boolean {
  if (countryCode === null || year === null) return false
  const firstYear = FIRST_YEARS.get(countryCode.toUpperCase())
  return firstYear !== undefined && year < firstYear
}
