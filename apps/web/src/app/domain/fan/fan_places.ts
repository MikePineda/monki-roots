import type { AncestorFan, FanPerson } from '../tree/ancestor_fan'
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

/** The known places around the centre. */
export function ancestorPlaces(places: readonly FanPlace[]): FanPlace[] {
  return places.filter(({ position }) => position !== CENTRE)
}
