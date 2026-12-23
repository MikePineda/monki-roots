import { AMBIGUOUS_NAMES, pointsToGeorgiaUsa } from './ambiguous_names.ts'
import type { AmbiguousName } from './ambiguous_names.ts'
import { COUNTRY_NAMES } from './country_names.ts'
import { HISTORIC_POLITIES } from './historic_polities.ts'
import { foldPlaceName } from './place_name_folding.ts'
import { readPlaceParts } from './place_part.ts'
import type { PlacePart } from './place_part.ts'
import type { PlacePrecision } from './place_precision.ts'
import { SUBDIVISION_NAMES, SUBDIVISIONS_ALSO_TOWNS } from './subdivision_names.ts'
import { isTooBroadPart } from './too_broad_place.ts'

export type PlaceMatch = 'country' | 'subdivision' | 'historic' | 'coordinates' | 'none'

export interface PlaceCountry {
  /** ISO 3166-1 alpha-2, or `null` when the text does not tell. */
  countryCode: string | null
  precision: PlacePrecision
  /** The text has doubts, or the country is the best answer and not the only one. */
  approximate: boolean
  /** What decided. */
  matched: PlaceMatch
}

export interface Coordinates {
  lat: number
  lng: number
}

interface NamedCountry {
  countryCode: string
  matched: 'country' | 'subdivision' | 'historic'
  approximate: boolean
}

interface Decision extends NamedCountry {
  /** The parts before the one that decided. */
  preceding: readonly PlacePart[]
}

/**
 * The country of today for a place somebody typed. The first name from the
 * right that a table knows decides, but a historic polity gives way to a country
 * of today beside it: `Košice, Slovakia, Czechoslovakia`. Coordinates make the place a point but, for
 * now, never tell its country.
 */
export function placeCountry(text: string, coordinates?: Coordinates | null): PlaceCountry {
  const isPoint = coordinates !== undefined && coordinates !== null
  const { parts, hedged } = readPlaceParts(text)
  const decision = decide(text, parts)
  if (decision === null) {
    return {
      countryCode: null,
      precision: isPoint ? 'point' : 'unknown',
      approximate: hedged,
      matched: isPoint ? 'coordinates' : 'none',
    }
  }
  const { countryCode, matched, approximate } = decision
  return {
    countryCode,
    precision: isPoint ? 'point' : precisionOf(decision),
    approximate: hedged || approximate,
    matched,
  }
}

function precisionOf({ matched, countryCode, preceding }: Decision): PlacePrecision {
  if (preceding.length === 0) return matched === 'country' ? 'country' : 'region'
  // Two parts are a town and its subdivision, even when they share the name.
  const isRegion =
    matched === 'country' && preceding.length === 1 && isRegionOf(preceding[0], countryCode)
  return isRegion ? 'region' : 'locality'
}

/** Whether the name is a subdivision of that country and cannot be a town as well. */
function isRegionOf(part: PlacePart, countryCode: string): boolean {
  const found = lookUp(part)
  if (found === null) return false
  if ('candidates' in found) return found.regionOf?.includes(countryCode) ?? false
  if (found.matched !== 'subdivision' || found.countryCode !== countryCode) return false
  return !part.spellings.some(({ name }) => SUBDIVISIONS_ALSO_TOWNS.has(name))
}

function decide(text: string, parts: readonly PlacePart[]): Decision | null {
  // A few countries have a comma in their own name.
  const whole = parts.length > 1 ? COUNTRY_NAMES.get(foldPlaceName(text)) : undefined
  if (whole !== undefined) {
    return { countryCode: whole, matched: 'country', approximate: false, preceding: [] }
  }
  for (let at = parts.length - 1; at >= 0; at--) {
    const found = lookUp(parts[at])
    if (found === null) continue
    const isLast = at === parts.length - 1
    const named = 'candidates' in found ? disambiguate(found, parts, at, isLast) : found
    if (named === null) continue
    const country = named.matched === 'subdivision' ? null : countryBeside(parts, at)
    if (country !== null) return country
    // An unknown name to the right may belong to somewhere else.
    return { ...named, approximate: named.approximate || !isLast, preceding: parts.slice(0, at) }
  }
  return null
}

/**
 * The country of today at `from`, or to its left with nothing but historic
 * polities and unknown names between: before a state, `Lebanon` is a town. Around
 * it only a name that no table knows casts a doubt.
 */
function countryBeside(parts: readonly PlacePart[], from: number): Decision | null {
  for (let at = from; at >= 0; at--) {
    const found = lookUp(parts[at])
    if (found === null) continue
    if ('candidates' in found || found.matched === 'subdivision') return null
    if (found.matched === 'historic') continue
    const isDoubtful = parts.slice(at + 1).some((part) => !isPolityOrTooBroad(part))
    return {
      ...found,
      approximate: found.approximate || isDoubtful,
      preceding: parts.slice(0, at),
    }
  }
  return null
}

function isPolityOrTooBroad(part: PlacePart): boolean {
  const found = lookUp(part)
  const isPolity = found !== null && 'matched' in found && found.matched === 'historic'
  return isPolity || isTooBroadPart(part)
}

type Ambiguity = AmbiguousName & { name: string }

/** The barest spelling is tried last, so `Reino de León` is not `León`. */
function lookUp({ spellings }: PlacePart): NamedCountry | Ambiguity | null {
  for (const { name, hedged } of spellings) {
    const ambiguous = AMBIGUOUS_NAMES.get(name)
    if (ambiguous !== undefined) return { ...ambiguous, name }
    const country = COUNTRY_NAMES.get(name)
    if (country !== undefined) {
      return { countryCode: country, matched: 'country', approximate: hedged }
    }
    const subdivision = SUBDIVISION_NAMES.get(name)
    if (subdivision !== undefined) {
      return { countryCode: subdivision, matched: 'subdivision', approximate: hedged }
    }
    const polity = HISTORIC_POLITIES.get(name)
    if (polity !== undefined) {
      return {
        countryCode: polity.countryCode,
        matched: 'historic',
        approximate: hedged || polity.approximate,
      }
    }
  }
  return null
}

function disambiguate(
  { name, candidates, otherwise }: Ambiguity,
  parts: readonly PlacePart[],
  at: number,
  isLast: boolean
): NamedCountry | null {
  for (let other = parts.length - 1; other >= 0; other--) {
    if (other === at) continue
    const found = lookUp(parts[other])
    if (found !== null && 'countryCode' in found && candidates.includes(found.countryCode)) {
      return found
    }
    if (parts[other].spellings.some((spelling) => pointsToGeorgiaUsa(name, spelling.name))) {
      return { countryCode: 'US', matched: 'subdivision', approximate: false }
    }
  }
  if (otherwise === null || !isLast) return null
  const matched = COUNTRY_NAMES.get(name) === otherwise ? 'country' : 'subdivision'
  return { countryCode: otherwise, matched, approximate: true }
}
