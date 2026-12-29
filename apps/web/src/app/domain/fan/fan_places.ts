import type { AncestorFan, FanPerson } from '../tree/ancestor_fan'
import { isDeviceOnly } from '../tree/device_only_person'
import type { GrandparentSlot } from '../tree/grandparent_slot'
import { CENTRE, generationAt, slotAt } from './fan_position'

/** A place of the fan where somebody is known. */
export interface FanPlace {
  position: number
  generation: number
  /** The grandparent of the centre it descends through. */
  slot: GrandparentSlot | null
  person: FanPerson
  /** The same person fills other places too: some of their descendants had children together. */
  repeated: boolean
}

/** Every known place, the centre first and then ring by ring. */
export function fanPlaces(fan: AncestorFan): FanPlace[] {
  const times = new Map<number, number>()
  for (const row of fan.person) times.set(row, (times.get(row) ?? 0) + 1)
  return Array.from(fan.position).flatMap((position, at) => {
    const row = fan.person[at]
    if (row < 0) return []
    return {
      position,
      generation: generationAt(position),
      slot: slotAt(position),
      person: fan.persons[row],
      repeated: (times.get(row) ?? 0) > 1,
    }
  })
}

/**
 * The places around the centre with an ancestor the tree knows. A relative who is on the
 * way up without being in the tree has a place, so that the fan can be walked through it,
 * and is nobody known: no count and no legend has them.
 */
export function ancestorPlaces(places: readonly FanPlace[]): FanPlace[] {
  return places.filter(({ position, person }) => position !== CENTRE && !isDeviceOnly(person.id))
}
