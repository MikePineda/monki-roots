import {
  GRANDPARENT_BRANCH,
  GRANDPARENT_BRANCH_NAMES,
  type GrandparentBranch,
  type LineEnd,
  type LineEnds,
} from '@monkiroots/shared'
import { isDeviceOnly } from '../tree/device_only_person'

/**
 * The ends among the persons the tree has. A relative who exists on this device only,
 * between a viewer and the tree, has one parent by construction: that is no gap that
 * anybody can fill in the tree, so they are in no list and in no count.
 */
export function recordedLineEnds(lines: LineEnds): LineEnds {
  const ends = lines.ends.filter(isRecorded)
  const halfOpen = lines.halfOpen.filter(isRecorded)
  if (ends.length === lines.ends.length && halfOpen.length === lines.halfOpen.length) return lines
  return {
    ends,
    halfOpen,
    byBranch: Object.fromEntries(
      GRANDPARENT_BRANCH_NAMES.map((name) => [
        name,
        { ends: countIn(ends, name), halfOpen: countIn(halfOpen, name) },
      ])
    ) as LineEnds['byBranch'],
  }
}

function isRecorded({ person }: LineEnd): boolean {
  return !isDeviceOnly(person)
}

function countIn(lines: readonly LineEnd[], name: GrandparentBranch): number {
  return lines.filter(({ branch }) => (branch & GRANDPARENT_BRANCH[name]) !== 0).length
}
