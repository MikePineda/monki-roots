import type { TreeLayout } from './family-tree-layout'
import type { TreeMark } from './family-tree-marks'

export interface TreeTrailStep {
  mark: TreeMark
  generation: number
  /** Somebody is between this one and the next, and is not named. */
  isFar: boolean
}

/** Along a line one can rest at every tenth generation. */
const REST = 10

/**
 * The way from the focus to somebody far up, in four steps at most: the focus, the parent
 * that tells the branch, the last rest below, and where one is.
 */
export function treeTrail({ spots, byId }: TreeLayout, id: string): TreeTrailStep[] {
  const line: number[] = []
  const here = byId.get(id)
  if (here === undefined || here.child < 0) return []
  for (let at = spots.indexOf(here); at >= 0; at = spots[at].child) line.push(at)
  line.reverse()
  const last = line.length - 1
  const rest = Math.floor((last - 1) / REST) * REST
  const stops = [...new Set([0, 1, rest, last])].sort((a, b) => a - b).filter((at) => at <= last)
  return stops.map((at, order) => ({
    mark: spots[line[at]].mark,
    generation: at,
    isFar: (stops[order + 1] ?? at + 1) > at + 1,
  }))
}
