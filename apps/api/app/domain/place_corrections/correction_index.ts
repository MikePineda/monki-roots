import type { LifeEvent, Place } from '@monkiroots/shared'
import { correctionCentury } from '#domain/place_corrections/correction_century'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { placeKey } from '#domain/place_corrections/place_key'

/** Finds the correction of an event by the two texts of its place and its year. */
export class CorrectionIndex {
  readonly #byPlace = new Map<string, PlaceCorrection[]>()

  constructor(corrections: readonly PlaceCorrection[]) {
    for (const correction of corrections) {
      const key = placeKey(correction.place, correction.standard)
      const known = this.#byPlace.get(key)
      if (known === undefined) this.#byPlace.set(key, [correction])
      else known.push(correction)
    }
  }

  /** Whatever the century. */
  ofPlace({ name, standardName }: Place): readonly PlaceCorrection[] {
    return this.#byPlace.get(placeKey(name, standardName)) ?? []
  }

  /** At most one: a file with two for the same century is refused. */
  ofEvent(place: Place, { year }: LifeEvent): PlaceCorrection | null {
    const century = year === null ? null : correctionCentury(year)
    const found = this.ofPlace(place).find(
      ({ centuries }) => centuries === 'all' || (century !== null && centuries.includes(century))
    )
    return found ?? null
  }
}
