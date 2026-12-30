import type { EstimatedYear, Gender, GrandparentBranch, KinshipLocale } from '@monkiroots/shared'

/** The stars of nobody's branch: the viewer, the parents and the grandparents. */
export const NO_CONSTELLATION = 0
/** One for each great-grandparent. */
export const MOST_CONSTELLATIONS = 8

/** The branch of one great-grandparent, who is its head. */
export interface Constellation {
  /** The one its head passes on, as recorded; `null` when nobody can say it. */
  surname: string | null
  /** Another constellation has the same surname: it takes the kinship to tell them apart. */
  isShared: boolean
  /** What the head is to the viewer: "bisabuela". */
  kinship: Record<KinshipLocale, string>
  /**
   * The grandparent whose parent the head is. With the kinship, no two are
   * alike, unless two parents of somebody have the same gender.
   */
  branch: GrandparentBranch
  /** Of that grandparent: it picks the word for them. */
  grandparentGender: Gender
  stars: number
  /** The generation of its head, and the one of its farthest star. */
  nearest: number
  deepest: number
  /** The oldest that somebody recorded for one of its dead. */
  oldest: EstimatedYear | null
  legendary: number
  /** Reached by more than one path. */
  severalPaths: number
  /** Where its name goes: in its own sector, beyond nearly all of its stars when there is room. */
  x: number
  y: number
}
