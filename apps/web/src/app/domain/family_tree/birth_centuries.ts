import type { EstimatedYear } from '@monkiroots/shared'
import { centuryOf } from '../century'
import type { FamilyTree } from './family_tree'

/**
 * The century in which most of each generation of a drawing was born, by the births that
 * somebody recorded: never a year worked out from relatives, and nothing about the living.
 * Of two alike it is the later one. A generation without any such birth is left out.
 */
export function birthCenturies({ slots, persons }: FamilyTree): Map<number, number> {
  const counts: Map<number, number>[] = []
  for (const { kind, generation, person } of slots) {
    // Somebody drawn twice was born once.
    if (kind !== 'person') continue
    const { living, birth } = persons[person]
    if (living || birth === null) continue
    const century = centuryIn(birth)
    const row = (counts[generation] ??= new Map())
    row.set(century, (row.get(century) ?? 0) + 1)
  }
  const centuries = new Map<number, number>()
  for (const [generation, row] of counts.entries()) {
    if (row === undefined) continue
    const [[century]] = [...row].sort(([a, some], [b, others]) => others - some || b - a)
    centuries.set(generation, century)
  }
  return centuries
}

/** Of a year that `personBrief` gave: it has read what the snapshot says of a birth. */
const centuryIn = ({ year }: EstimatedYear) => centuryOf(year)
