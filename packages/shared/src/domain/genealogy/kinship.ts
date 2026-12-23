import { grandparentBranchArray, spreadUpwards } from './ancestor_paths.ts'
import type { GrandparentBranches } from './ancestor_paths.ts'
import { generationArrays } from './generations.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export type AncestorSide = 'paternal' | 'maternal' | 'both'

/** What a person is to the root. A value, never a text: `kinshipLabel` renders it. */
export type Kinship =
  | { kind: 'self' }
  | {
      kind: 'ancestor'
      /** Shortest distance when there are several. */
      generations: number
      side: AncestorSide
      /** 0 for a plain parent. */
      grandparentBranches: GrandparentBranches
    }
  | { kind: 'descendant'; generations: number }
  | { kind: 'sibling'; half: boolean }
  /** Sibling of the ancestor at that generation: 1 is an aunt or uncle. */
  | { kind: 'ancestorSibling'; generations: number }
  | { kind: 'spouse' }
  /** Partner of an ancestor who is not an ancestor. */
  | { kind: 'spouseOfAncestor'; generations: number }
  /** Generations up from the root and down to the person, through their nearest common ancestor. */
  | { kind: 'cousinOrOther'; up: number; down: number }
  | { kind: 'unrelated' }

const PATERNAL = 1
const MATERNAL = 2

/**
 * Prepares the root once and answers for any number of persons. When several
 * relationships hold, the first in the order of the `Kinship` type wins.
 */
export function kinshipFrom(graph: TreeGraph, rootId: string): (personId: string) => Kinship {
  const { fatherOf, motherOf, partnersOf } = graph
  const root = personIndex(graph, rootId)
  const { ancestors, min: up } = generationArrays(graph, root)
  const branches = grandparentBranchArray(graph, ancestors)
  const sides = sideArray(graph, ancestors)

  const relationship = (person: number): Kinship => {
    if (person === root) return { kind: 'self' }
    if (up[person] > 0) {
      return {
        kind: 'ancestor',
        generations: up[person],
        side:
          sides[person] === PATERNAL
            ? 'paternal'
            : sides[person] === MATERNAL
              ? 'maternal'
              : 'both',
        grandparentBranches: branches[person],
      }
    }

    const down = distancesUp(graph, person)
    const rootBelow = down.get(root)
    if (rootBelow !== undefined) return { kind: 'descendant', generations: rootBelow }

    const parents = [fatherOf[person], motherOf[person]].filter((parent) => parent !== NO_PERSON)
    if (parents.some((parent) => up[parent] === 1)) {
      return { kind: 'sibling', half: isHalfSibling(graph, root, person) }
    }
    const nearestParent = smallest(parents.map((parent) => up[parent]).filter((at) => at > 0))
    if (nearestParent !== null) return { kind: 'ancestorSibling', generations: nearestParent - 1 }

    const partners = partnersOf.values.subarray(
      partnersOf.offsets[person],
      partnersOf.offsets[person + 1]
    )
    if (partners.includes(root)) return { kind: 'spouse' }
    const nearestPartner = smallest(Array.from(partners, (at) => up[at]).filter((at) => at > 0))
    if (nearestPartner !== null) return { kind: 'spouseOfAncestor', generations: nearestPartner }

    return nearestCommonAncestor(up, down) ?? { kind: 'unrelated' }
  }

  return (personId) => relationship(personIndex(graph, personId))
}

/** Relationship between the root and one person. For many persons use `kinshipFrom`. */
export function kinshipBetween(graph: TreeGraph, rootId: string, personId: string): Kinship {
  return kinshipFrom(graph, rootId)(personId)
}

function sideArray(graph: TreeGraph, ancestors: Int32Array): Uint8Array {
  const sides = new Uint8Array(graph.persons.length)
  const father = graph.fatherOf[ancestors[0]]
  const mother = graph.motherOf[ancestors[0]]
  if (father !== NO_PERSON) sides[father] |= PATERNAL
  if (mother !== NO_PERSON) sides[mother] |= MATERNAL
  spreadUpwards(graph, ancestors, sides)
  return sides
}

/** Fewest generations from the person up to each of their ancestors, themselves included. */
function distancesUp(graph: TreeGraph, person: number): Map<number, number> {
  const distances = new Map([[person, 0]])
  const queue = [person]
  for (const at of queue) {
    for (const parent of [graph.fatherOf[at], graph.motherOf[at]]) {
      if (parent === NO_PERSON || distances.has(parent)) continue
      distances.set(parent, distances.get(at)! + 1)
      queue.push(parent)
    }
  }
  return distances
}

/**
 * Half siblings only when the tree proves it: between two persons who share a
 * parent there are three. Who is called the father does not matter, because parents
 * without a role take the two places in the order of the source.
 */
function isHalfSibling({ fatherOf, motherOf }: TreeGraph, a: number, b: number): boolean {
  const parents = new Set([fatherOf[a], motherOf[a], fatherOf[b], motherOf[b]])
  parents.delete(NO_PERSON)
  return parents.size > 2
}

/** Fewest steps in total; on a tie, the one nearer to the root. */
function nearestCommonAncestor(up: Int32Array, down: Map<number, number>): Kinship | null {
  let best: { up: number; down: number } | null = null
  for (const [person, stepsDown] of down) {
    const stepsUp = up[person]
    if (stepsUp < 0) continue
    const difference = best === null ? -1 : stepsUp + stepsDown - (best.up + best.down)
    if (best === null || difference < 0 || (difference === 0 && stepsUp < best.up)) {
      best = { up: stepsUp, down: stepsDown }
    }
  }
  return best && { kind: 'cousinOrOther', ...best }
}

function smallest(values: readonly number[]): number | null {
  return values.length === 0 ? null : Math.min(...values)
}
