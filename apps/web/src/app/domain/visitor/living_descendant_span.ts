import { LONGEST_ASSUMED_LIFE, type Gender } from '@monkiroots/shared'
import { NO_GENERATION } from './generations_from_root'

/**
 * The oldest age at which the rule lets somebody have a child. Later ones exist, and a
 * tree has many more wrong dates than fathers of seventy.
 */
export const OLDEST_PARENT_AGE: Record<Gender, number> = { female: 50, male: 70, unknown: 70 }

/**
 * How far above the root somebody without any date may be and still have a living
 * child: the great-grandparents. A sibling of a grandparent of the root may well be
 * alive, and is their child; a generation further, no child is.
 */
export const UNDATED_GENERATIONS = 3

/** How far below somebody the living relative is looked for: a child, or a grandchild. */
export type StepsBelow = 1 | 2

/** What the rule looks at: never a name, and for the living nothing but that they live. */
export interface PossibleAncestor {
  living: boolean
  gender: Gender
  /** The known or estimated year of the dead; `null` for the living and for whom nothing dates. */
  year: number | null
  /** Counted from the root (`generationsFromRoot`), for whom nothing dates. */
  generation: number
}

/**
 * Whether somebody could have a child, or a grandchild, who is alive in `thisYear`:
 * whoever comes into a tree by a link is alive, so nobody else can be their parent.
 *
 * - The living can.
 * - Somebody dated can when their last possible child (born when they were
 *   `OLDEST_PARENT_AGE`) would be at most `LONGEST_ASSUMED_LIFE` now, the age up to which
 *   the tree itself takes somebody for alive. Each further step adds the 70 years of a
 *   father: a grandchild is reached through a parent nobody recorded.
 * - Somebody without any date can when they are at most `UNDATED_GENERATIONS` above the
 *   root, and one more for each further step.
 *
 * `thisYear` is passed in: nothing here looks at a clock.
 */
export function mayHaveLivingDescendant(
  person: PossibleAncestor,
  steps: StepsBelow,
  thisYear: number
): boolean {
  if (person.living) return true
  if (person.year !== null) {
    const lastChild = person.year + OLDEST_PARENT_AGE[person.gender]
    const lastBirth = lastChild + (steps - 1) * OLDEST_PARENT_AGE.unknown
    return lastBirth + LONGEST_ASSUMED_LIFE >= thisYear
  }
  if (person.generation === NO_GENERATION) return false
  return person.generation <= UNDATED_GENERATIONS + (steps - 1)
}
