import { ancestorsInOrder } from './ancestor_order.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

/** The bit of each of the root's grandparents in a `GrandparentBranches` set. */
export const GRANDPARENT_BRANCH = {
  fathersFather: 1,
  fathersMother: 2,
  mothersFather: 4,
  mothersMother: 8,
} as const

export type GrandparentBranch = keyof typeof GRANDPARENT_BRANCH

/** The four branches in their usual order. */
export const GRANDPARENT_BRANCH_NAMES: readonly GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]

/** Any combination of `GRANDPARENT_BRANCH` bits; 0 for the root and for a plain parent. */
export type GrandparentBranches = number

/** Paths from the root by graph position; `0n` for persons who are not ancestors. */
export function pathCountArray(graph: TreeGraph, ancestors: Int32Array): bigint[] {
  const counts = new Array<bigint>(graph.persons.length).fill(0n)
  counts[ancestors[0]] = 1n
  for (const person of ancestors) {
    const father = graph.fatherOf[person]
    const mother = graph.motherOf[person]
    if (father !== NO_PERSON) counts[father] += counts[person]
    if (mother !== NO_PERSON) counts[mother] += counts[person]
  }
  return counts
}

/** Number of different paths from the root to each ancestor. The root itself has one. */
export function countAncestorPaths(graph: TreeGraph, rootId: string): ReadonlyMap<string, bigint> {
  const ancestors = ancestorsInOrder(graph, personIndex(graph, rootId))
  const counts = pathCountArray(graph, ancestors)
  const byId = new Map<string, bigint>()
  for (const person of ancestors) byId.set(graph.persons[person].id, counts[person])
  return byId
}

/** The position of each grandparent of the root, or `NO_PERSON`. */
export function grandparentsOf(graph: TreeGraph, root: number): Record<GrandparentBranch, number> {
  const { fatherOf, motherOf } = graph
  const father = fatherOf[root]
  const mother = motherOf[root]
  return {
    fathersFather: father === NO_PERSON ? NO_PERSON : fatherOf[father],
    fathersMother: father === NO_PERSON ? NO_PERSON : motherOf[father],
    mothersFather: mother === NO_PERSON ? NO_PERSON : fatherOf[mother],
    mothersMother: mother === NO_PERSON ? NO_PERSON : motherOf[mother],
  }
}

/** Branch sets by graph position. `ancestors` comes from `ancestorsInOrder`. */
export function grandparentBranchArray(graph: TreeGraph, ancestors: Int32Array): Uint8Array {
  const branches = new Uint8Array(graph.persons.length)
  const grandparents = grandparentsOf(graph, ancestors[0])
  for (const name of GRANDPARENT_BRANCH_NAMES) {
    if (grandparents[name] !== NO_PERSON) branches[grandparents[name]] |= GRANDPARENT_BRANCH[name]
  }
  spreadUpwards(graph, ancestors, branches)
  return branches
}

/** Passes the bits of every person on to both parents. */
export function spreadUpwards(graph: TreeGraph, ancestors: Int32Array, bits: Uint8Array): void {
  for (const person of ancestors) {
    const father = graph.fatherOf[person]
    const mother = graph.motherOf[person]
    if (father !== NO_PERSON) bits[father] |= bits[person]
    if (mother !== NO_PERSON) bits[mother] |= bits[person]
  }
}

/** Through which of the root's grandparents each ancestor is reached, by person id. */
export function ancestorBranches(
  graph: TreeGraph,
  rootId: string
): ReadonlyMap<string, GrandparentBranches> {
  const ancestors = ancestorsInOrder(graph, personIndex(graph, rootId))
  const branches = grandparentBranchArray(graph, ancestors)
  const byId = new Map<string, GrandparentBranches>()
  for (const person of ancestors) byId.set(graph.persons[person].id, branches[person])
  return byId
}

interface PartialPath {
  person: number
  length: number
  below: PartialPath | null
}

/**
 * Up to `limit` paths from the root to one ancestor, shortest first, each as
 * person ids from the root up. Empty when the person is not an ancestor.
 *
 * Every partial path is queued under the length of its best completion, so
 * the search never enters a branch that does not lead to the ancestor.
 */
export function exampleAncestorPaths(
  graph: TreeGraph,
  rootId: string,
  ancestorId: string,
  limit: number
): string[][] {
  const root = personIndex(graph, rootId)
  const stepsLeft = stepsUpTo(graph, personIndex(graph, ancestorId))
  if (stepsLeft[root] === -1) return []

  const paths: string[][] = []
  const byFinalLength: (PartialPath[] | undefined)[] = []
  const queue = (person: number, below: PartialPath | null) => {
    if (person === NO_PERSON || stepsLeft[person] === -1) return
    const length = below === null ? 0 : below.length + 1
    const bucket = (byFinalLength[length + stepsLeft[person]] ??= [])
    bucket.push({ person, length, below })
  }

  queue(root, null)
  // Buckets for longer paths appear while this runs; the loop reaches them too.
  for (const bucket of byFinalLength) {
    while (bucket !== undefined && bucket.length > 0) {
      if (paths.length >= limit) return paths
      const partial = bucket.pop()!
      if (stepsLeft[partial.person] === 0) {
        paths.push(idsFromRoot(graph, partial))
        continue
      }
      // Last in, first out: the father's side comes out first.
      queue(graph.motherOf[partial.person], partial)
      queue(graph.fatherOf[partial.person], partial)
    }
  }
  return paths
}

/** Fewest generations from each person up to `ancestor`; -1 for persons who do not descend from them. */
function stepsUpTo(graph: TreeGraph, ancestor: number): Int32Array {
  const { offsets, values } = graph.childrenOf
  const steps = new Int32Array(graph.persons.length).fill(-1)
  steps[ancestor] = 0
  const queue = [ancestor]
  for (const person of queue) {
    for (let at = offsets[person]; at < offsets[person + 1]; at++) {
      if (steps[values[at]] !== -1) continue
      steps[values[at]] = steps[person] + 1
      queue.push(values[at])
    }
  }
  return steps
}

function idsFromRoot(graph: TreeGraph, last: PartialPath): string[] {
  const ids: string[] = []
  for (let at: PartialPath | null = last; at !== null; at = at.below) {
    ids.push(graph.persons[at.person].id)
  }
  return ids.reverse()
}
