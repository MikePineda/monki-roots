import type { EstimatedYear } from '@monkiroots/shared'
import { centuryOf } from '../century'
import type { FamilyTreePerson } from './family_tree'

/** Signed like `centuryOf`; the same one twice when all are of it. */
export interface CenturySpan {
  from: number
  to: number
}

/**
 * From the first to the last century in which some persons were born, by the births that
 * somebody recorded: never a year worked out from relatives, and nothing about the living.
 * `null` without any such birth.
 */
export function birthCenturies(
  persons: Iterable<Pick<FamilyTreePerson, 'birth' | 'living'>>
): CenturySpan | null {
  let [from, to] = [Infinity, -Infinity]
  for (const { birth, living } of persons) {
    if (living || birth === null) continue
    const century = centuryIn(birth)
    from = Math.min(from, century)
    to = Math.max(to, century)
  }
  return from > to ? null : { from, to }
}

/** Of a year that `personBrief` gave: it has read what the snapshot says of a birth. */
const centuryIn = ({ year }: EstimatedYear) => centuryOf(year)
