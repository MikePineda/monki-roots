import type { Place } from '@monkiroots/shared'
import { locatedPlace } from '#domain/tree_import/located_place'
import type { WrittenPlace } from '#domain/tree_import/located_place'
import { countSkipped } from '#domain/tree_import/skipped_entries'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'
import { asList, asRecord, asText } from '#domain/tree_import/untrusted_value'

/**
 * The places of an export document. A listed place is named by its own names
 * only, never by the text of a fact: that text may be a living person's, and the
 * place is served for as long as anybody else's fact points at it. The same goes
 * for the standardised text of a fact.
 */
export class PlaceCatalog {
  readonly #places = new Map<string, Place>()
  #ownPlaces = 0

  constructor(entries: readonly unknown[], skipped: SkippedEntries) {
    for (const entry of entries) {
      const record = asRecord(entry)
      const id = asText(record?.id)
      if (record === null || id === null || this.#places.has(id)) {
        countSkipped(skipped, 'place')
        continue
      }
      const name = asList(record.names)
        .map((value) => asText(asRecord(value)?.value))
        .find((value) => value !== null)
      const located = isDegrees(record.latitude, 90) && isDegrees(record.longitude, 180)
      this.#add({
        id,
        name: name ?? '',
        standardName: null,
        lat: located ? (record.latitude as number) : null,
        lng: located ? (record.longitude as number) : null,
      })
    }
  }

  /** The id of the place a fact names. It may name one the document does not have. */
  idFor(factPlace: unknown): string | null {
    const record = asRecord(factPlace)
    if (record === null) return null
    const standardName = asText(asRecord(asList(record.normalized)[0])?.value)
    const name = asText(record.original) ?? standardName
    const reference = asText(record.description)?.replace(/^#/, '') || null
    const listed = reference === null ? undefined : this.#places.get(reference)
    if (listed !== undefined) {
      return listed.name === '' && name !== null
        ? this.#ownPlace(name, standardName, listed)
        : listed.id
    }
    return name === null ? reference : this.#typedPlace(name, standardName)
  }

  all(): Place[] {
    return [...this.#places.values()]
  }

  /** Belongs to one fact, so redacting the fact removes the text too. */
  #ownPlace(name: string, standardName: string | null, { lat, lng }: Place): string {
    let id: string
    do id = `fact:${++this.#ownPlaces}`
    while (this.#places.has(id))
    this.#add({ id, name, standardName, lat, lng })
    return id
  }

  /** Shared by everybody with the same two texts, so it tells nothing of one of them. */
  #typedPlace(name: string, standardName: string | null): string {
    const id =
      standardName === null ? `typed:${name}` : `standard:${JSON.stringify([name, standardName])}`
    if (!this.#places.has(id)) this.#add({ id, name, standardName, lat: null, lng: null })
    return id
  }

  #add(place: WrittenPlace): void {
    this.#places.set(place.id, locatedPlace(place))
  }
}

function isDegrees(value: unknown, limit: number): boolean {
  return typeof value === 'number' && Math.abs(value) <= limit
}
