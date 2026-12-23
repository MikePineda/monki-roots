import { resolveYear } from '@monkiroots/shared'
import type { LifeEvent } from '@monkiroots/shared'
import type { PlaceCatalog } from '#domain/tree_import/place_catalog'
import { countSkipped } from '#domain/tree_import/skipped_entries'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'
import { asList, asRecord, asText, isGedcomxType } from '#domain/tree_import/untrusted_value'

export type FactType = 'Birth' | 'Death' | 'Marriage'

/** Finds the birth, death or marriage among the facts of a person or a couple. */
export class LifeEventReader {
  readonly #places: PlaceCatalog
  readonly #skipped: SkippedEntries

  constructor(places: PlaceCatalog, skipped: SkippedEntries) {
    this.#places = places
    this.#skipped = skipped
  }

  /** One event per type asked for. The fact marked as primary wins, then the first one. */
  read<T extends FactType>(facts: unknown, types: readonly T[]): Record<T, LifeEvent | null> {
    const chosen = new Map<T, Record<string, unknown>>()
    for (const entry of asList(facts)) {
      const fact = asRecord(entry)
      if (fact === null || typeof fact.type !== 'string') {
        countSkipped(this.#skipped, 'fact')
        continue
      }
      const type = types.find((name) => isGedcomxType(fact.type, name))
      if (type === undefined) continue
      const current = chosen.get(type)
      if (current === undefined || (fact.primary === true && current.primary !== true)) {
        chosen.set(type, fact)
      }
    }
    return Object.fromEntries(types.map((type) => [type, this.#event(chosen.get(type))])) as Record<
      T,
      LifeEvent | null
    >
  }

  #event(fact: Record<string, unknown> | undefined): LifeEvent | null {
    if (fact === undefined) return null
    const date = asRecord(fact.date)
    const formal = asText(date?.formal)
    const original = asText(date?.original)
    return {
      year: resolveYear(formal, original),
      formal,
      original,
      placeId: this.#places.idFor(fact.place),
    }
  }
}
