import type { Place } from '@monkiroots/shared'
import { countSkipped } from '#domain/tree_import/skipped_entries'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'
import { asList, asRecord, asText } from '#domain/tree_import/untrusted_value'

/**
 * The places of an export document. A fact that only typed the name of its
 * place gets one without coordinates, shared by everybody who typed the same.
 */
export class PlaceCatalog {
  readonly #places = new Map<string, Place>()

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
      this.#places.set(id, {
        id,
        name: name ?? '',
        lat: located ? (record.latitude as number) : null,
        lng: located ? (record.longitude as number) : null,
        countryCode: null,
      })
    }
  }

  /** The id of the place a fact names. It may name one the document does not have. */
  idFor(factPlace: unknown): string | null {
    const record = asRecord(factPlace)
    if (record === null) return null
    const original = asText(record.original)
    const reference = asText(record.description)?.replace(/^#/, '') || null
    const listed = reference === null ? undefined : this.#places.get(reference)
    if (listed !== undefined) {
      if (listed.name === '' && original !== null) listed.name = original
      return listed.id
    }
    return original === null ? reference : this.#typedPlace(original)
  }

  all(): Place[] {
    return [...this.#places.values()]
  }

  #typedPlace(name: string): string {
    const id = `typed:${name}`
    if (!this.#places.has(id)) {
      this.#places.set(id, { id, name, lat: null, lng: null, countryCode: null })
    }
    return id
  }
}

function isDegrees(value: unknown, limit: number): boolean {
  return typeof value === 'number' && Math.abs(value) <= limit
}
