import type { GrandparentBranch } from '@monkiroots/shared'
import type { DescendantViewer } from './descendant_viewer'

/**
 * How much the tree knows of the two sides of a viewer. Everybody of the tree has them as
 * `recorded`. Somebody who is not in it said whose grandchild they are and not through
 * whom: the parent in between is `parentUnplaced`, and nothing says whether that side is
 * the father's or the mother's. One step farther not even the grandparent is known:
 * `grandparentUnplaced`.
 */
export type ViewerSides = 'recorded' | 'parentUnplaced' | 'grandparentUnplaced'

export function viewerSides(descends: Pick<DescendantViewer, 'steps'> | null): ViewerSides {
  if (descends === null || descends.steps === 1) return 'recorded'
  return descends.steps === 2 ? 'parentUnplaced' : 'grandparentUnplaced'
}

/**
 * The relative in between stands where a father would, because they have to stand
 * somewhere. What their line is called must not repeat that guess: a grandfather on a
 * side nobody named is "grandfather", and the side the tree cannot have is "the other".
 */
const UNPLACED: Record<Exclude<ViewerSides, 'recorded'>, Record<GrandparentBranch, string>> = {
  parentUnplaced: {
    fathersFather: 'grandfather',
    fathersMother: 'grandmother',
    mothersFather: 'otherGrandfather',
    mothersMother: 'otherGrandmother',
  },
  grandparentUnplaced: {
    fathersFather: 'grandparent',
    fathersMother: 'otherGrandparent',
    mothersFather: 'otherGrandfather',
    mothersMother: 'otherGrandmother',
  },
}

/** The last part of the key of every text that names one of the four grandparents. */
export function branchWord(branch: GrandparentBranch, sides: ViewerSides): string {
  return sides === 'recorded' ? branch : UNPLACED[sides][branch]
}

/** The key of the half of a fan: the father's and the mother's, or the known and the other. */
export function sideKey(parent: 'father' | 'mother', sides: ViewerSides): string {
  if (sides === 'recorded') return `fan.${parent}Side`
  return parent === 'father' ? 'fan.knownSide' : 'fan.otherSide'
}
