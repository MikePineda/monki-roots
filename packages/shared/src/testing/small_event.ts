import { parseGedcomxDate } from '../domain/genealogy/gedcomx_date.ts'
import type { LifeEvent } from '../domain/genealogy/tree_graph.ts'
import type { SmallTreePlace } from './small_tree.ts'

/** An event with a formal date, a place or both, for a `smallTree`. */
export function smallEvent(formal: string | null, placeId: string | null = null): LifeEvent {
  const year = formal === null ? null : (parseGedcomxDate(formal)?.year ?? null)
  return { year, formal, original: null, placeId }
}

/** One place in each country, named by its code. With `?` after the code it is approximate. */
export function smallPlaces(...countries: string[]): SmallTreePlace[] {
  return countries.map((id) => ({
    id,
    name: id,
    lat: null,
    lng: null,
    countryCode: id.replace('?', ''),
    approximate: id.endsWith('?'),
  }))
}
