import { isPlacedOutOfItsTime, isTooBroadPlace } from '@monkiroots/shared'
import type { LifeEvent, Place, PlaceMatch, PlacePrecision, TreeData } from '@monkiroots/shared'
import { countryOf, decidingText } from '#domain/tree_import/located_place'

/** How well the places of an import are known. Safe to print. */
export interface PlaceReport {
  total: number
  withCountry: number
  byPrecision: Record<PlacePrecision, number>
  byMatch: Record<PlaceMatch, number>
  /** How many end in a continent, a union or a land that several countries share. */
  tooBroad: number
  /** Births, deaths and marriages in a land before its time: they are shown without a country. */
  eventsOutOfTheirTime: number
  /** The names the tables lack, and how many places end in each. Most frequent first. */
  unmatchedEndings: { ending: string; places: number }[]
}

const MAX_ENDINGS = 20
/** What a single place ends in may be anything, a person included. */
const MIN_PLACES_PER_ENDING = 2
/** No digits, so no addresses, and nothing a terminal would obey. */
const NAME_LIKE = /^[\p{L}\p{M} .'’()?-]{2,40}$/u

export function placeReport(tree: TreeData): PlaceReport {
  const byPrecision = { point: 0, locality: 0, region: 0, country: 0, unknown: 0 }
  const byMatch = { country: 0, subdivision: 0, historic: 0, coordinates: 0, none: 0 }
  let withCountry = 0
  let tooBroad = 0
  for (const place of tree.places) {
    byPrecision[place.precision]++
    byMatch[countryOf(place).matched]++
    if (place.countryCode !== null) withCountry++
    else if (isTooBroadPlace(decidingText(place))) tooBroad++
  }
  return {
    total: tree.places.length,
    withCountry,
    byPrecision,
    byMatch,
    tooBroad,
    eventsOutOfTheirTime: eventsOutOfTheirTime(tree),
    unmatchedEndings: unmatchedEndings(tree),
  }
}

function eventsOutOfTheirTime({ persons, couples, places }: TreeData): number {
  const placesById = new Map(places.map((place) => [place.id, place]))
  const events = [
    ...persons.flatMap(({ birth, death }) => [birth, death]),
    ...couples.map(({ marriage }) => marriage),
  ]
  return events.filter((event) => isPlacedOutOfItsTime({ placesById }, event)).length
}

function unmatchedEndings(tree: TreeData): PlaceReport['unmatchedEndings'] {
  const publicPlaces = placesOfTheDeceasedOnly(tree)
  const endings = new Map<string, { ending: string; places: number }>()
  for (const place of tree.places) {
    if (place.countryCode !== null || !publicPlaces.has(place.id)) continue
    const ending = endingOf(place)
    if (ending === null || isTooBroadPlace(ending)) continue
    const key = ending.toLowerCase()
    const known = endings.get(key)
    if (known === undefined) endings.set(key, { ending, places: 1 })
    else known.places++
  }
  return [...endings.values()]
    .filter(({ places }) => places >= MIN_PLACES_PER_ENDING)
    .sort((a, b) => b.places - a.places || (a.ending < b.ending ? -1 : 1))
    .slice(0, MAX_ENDINGS)
}

/** The last of several parts. A text of one part would be the whole place. */
function endingOf(place: Place): string | null {
  const parts = decidingText(place)
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter((part) => part !== '')
  const last = parts.length > 1 ? parts[parts.length - 1] : ''
  return NAME_LIKE.test(last) ? last : null
}

/** Named by an event of the deceased and by none of somebody who is or may be living. */
function placesOfTheDeceasedOnly(tree: TreeData): Set<string> {
  const ofTheDeceased = new Set<string>()
  const ofTheLiving = new Set<string>()
  const add = (event: LifeEvent | null, isDeceased: boolean) => {
    if (event === null || event.placeId === null) return
    const places = isDeceased ? ofTheDeceased : ofTheLiving
    places.add(event.placeId)
  }
  const deceased = new Set<string>()
  for (const { id, living, birth, death } of tree.persons) {
    if (!living) deceased.add(id)
    add(birth, !living)
    add(death, !living)
  }
  for (const { person1Id, person2Id, marriage } of tree.couples) {
    add(marriage, deceased.has(person1Id) && deceased.has(person2Id))
  }
  for (const id of ofTheLiving) ofTheDeceased.delete(id)
  return ofTheDeceased
}
