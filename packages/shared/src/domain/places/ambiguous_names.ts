import { foldPlaceName } from './place_name_folding.ts'

export interface AmbiguousName {
  /** The countries that have a well-known place of this name. */
  candidates: readonly string[]
  /**
   * The country when no other part decides. It counts as approximate, and only
   * when the name comes last. `null` where a choice would be a coin toss.
   */
  otherwise: string | null
  /** The candidates where it is a first-level subdivision and no town worth the name. */
  regionOf?: readonly string[]
}

const BY_NAME: Readonly<Record<string, AmbiguousName>> = {
  // A country and a state. `pointsToGeorgiaUsa` knows more signs.
  'Georgia': { candidates: ['US', 'GE'], otherwise: 'GE', regionOf: ['US'] },
  // Towns and regions of Spain whose name went to the Americas.
  'León': { candidates: ['ES', 'MX', 'NI'], otherwise: null },
  'Córdoba': { candidates: ['ES', 'AR', 'MX', 'CO'], otherwise: null },
  'Guadalajara': { candidates: ['ES', 'MX'], otherwise: null },
  'Santiago': { candidates: ['CL', 'ES', 'CU', 'DO', 'MX', 'PA'], otherwise: null },
  'Toledo': { candidates: ['ES', 'US'], otherwise: null },
  'Valencia': { candidates: ['ES', 'VE'], otherwise: null },
  'Cartagena': { candidates: ['ES', 'CO', 'CL'], otherwise: null },
  'Mérida': { candidates: ['MX', 'ES', 'VE'], otherwise: null },
  'Durango': { candidates: ['MX', 'ES', 'US'], otherwise: null },
  // Also how Spanish calls the island country (`GD`).
  'Granada': { candidates: ['ES', 'NI', 'CO', 'GD'], otherwise: null },
  'Santander': { candidates: ['ES', 'CO'], otherwise: null },
  'La Rioja': { candidates: ['ES', 'AR'], otherwise: 'ES', regionOf: ['ES'] },
  // The other Galicia lies in Poland and Ukraine.
  'Galicia': { candidates: ['ES', 'PL', 'UA'], otherwise: 'ES', regionOf: ['ES'] },
  // Regions that a border cuts.
  'Limburg': { candidates: ['NL', 'BE', 'DE'], otherwise: null },
  'Limburgo': { candidates: ['NL', 'BE', 'DE'], otherwise: null },
  'Brabant': { candidates: ['NL', 'BE'], otherwise: null },
  'Brabante': { candidates: ['NL', 'BE'], otherwise: null },
  'Ulster': { candidates: ['IE', 'GB'], otherwise: null },
  // Swiss cantons in other languages, also towns, a valley and an island elsewhere.
  'Friburgo': { candidates: ['CH', 'DE'], otherwise: null },
  'Neuenburg': { candidates: ['CH', 'DE'], otherwise: null },
  'Tessin': { candidates: ['CH', 'DE'], otherwise: null, regionOf: ['CH'] },
  'Tesino': { candidates: ['CH', 'IT'], otherwise: null, regionOf: ['CH'] },
  'Wallis': { candidates: ['CH', 'WF'], otherwise: null, regionOf: ['CH'] },
  // Spanish names of islands that are also those of countless towns.
  'Guadalupe': { candidates: ['GP', 'MX', 'ES', 'US'], otherwise: 'GP' },
  'San Bartolomé': { candidates: ['BL', 'MX', 'ES', 'GT'], otherwise: 'BL' },
  'San Martín': { candidates: ['MF', 'AR', 'MX', 'ES', 'PE'], otherwise: 'MF' },
  'Santa Elena': { candidates: ['SH', 'EC', 'MX', 'ES'], otherwise: 'SH' },
  'Santa Lucía': { candidates: ['LC', 'MX', 'ES', 'GT'], otherwise: 'LC' },
}

/** Folded name → what it may be. It goes before every other table. */
export const AMBIGUOUS_NAMES: ReadonlyMap<string, AmbiguousName> = new Map(
  Object.entries(BY_NAME).map(([name, meaning]) => [foldPlaceName(name), meaning])
)

const GEORGIA = foldPlaceName('Georgia')
const COUNTY = /^(?:county of|condado de) .|. (?:county|co)$/
const CITIES_OF_THE_STATE = new Set(['atlanta', 'augusta', 'savannah', 'macon', 'athens'])

/**
 * Whether another part of the text names the state of Georgia without naming
 * its country: a county, which the country does not have, or a large city.
 */
export function pointsToGeorgiaUsa(ambiguousName: string, otherName: string): boolean {
  return ambiguousName === GEORGIA && (COUNTY.test(otherName) || CITIES_OF_THE_STATE.has(otherName))
}
