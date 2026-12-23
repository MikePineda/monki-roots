import type { ParentLink } from './tree_graph.ts'

/** A parent link that was cut because it made somebody their own ancestor. */
export interface CycleWarning {
  kind: 'cycle_cut'
  /** Shortest cycle through the cut link: the child first, then each parent up to the one that closes it. */
  cycle: string[]
  cutLink: ParentLink
}

export interface CycleCutResult {
  /** The links that remain, in their original order. They form no cycle. */
  links: ParentLink[]
  /** One warning per cut link, ordered by child id and parent id. */
  warnings: CycleWarning[]
}

/** Links between persons numbered in id order, so comparing numbers compares ids. */
interface LinkNetwork {
  ids: string[]
  offsets: Int32Array
  /** Link rows of each child, ordered by parent id. */
  rows: Int32Array
  parentOfRow: Int32Array
}

/**
 * Cuts every cycle at the link whose child has the smallest id in that cycle.
 * The result does not depend on the order of the links.
 *
 * Every cycle lives inside a strongly connected group. All cycles through the
 * smallest person of a group are cut at that person, so their links within the
 * group go; what is left of the group is split and searched again.
 */
export function cutCycles(links: readonly ParentLink[]): CycleCutResult {
  const network = linkNetwork(links)
  const count = network.ids.length
  const search = new ComponentSearch(network)
  const cutRows = new Set<number>()
  const warnings: CycleWarning[] = []

  const pending: number[][] = [Array.from({ length: count }, (_, node) => node)]
  while (pending.length > 0) {
    for (const group of search.cyclicGroups(pending.pop()!)) {
      let smallest = group[0]
      for (const node of group) if (node < smallest) smallest = node
      for (let at = network.offsets[smallest]; at < network.offsets[smallest + 1]; at++) {
        const row = network.rows[at]
        if (!search.sameGroup(smallest, network.parentOfRow[row])) continue
        cutRows.add(row)
        warnings.push({
          kind: 'cycle_cut',
          cycle: search.shortestCycle(smallest, network.parentOfRow[row]),
          cutLink: links[row],
        })
      }
      if (group.length > 1) pending.push(group.filter((node) => node !== smallest))
    }
  }

  warnings.sort(
    (a, b) =>
      compareIds(a.cutLink.childId, b.cutLink.childId) ||
      compareIds(a.cutLink.parentId, b.cutLink.parentId)
  )
  return { links: links.filter((_, row) => !cutRows.has(row)), warnings }
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function linkNetwork(links: readonly ParentLink[]): LinkNetwork {
  const unique = new Set<string>()
  for (const { childId, parentId } of links) unique.add(childId).add(parentId)
  const ids = [...unique].sort(compareIds)
  const numberOf = new Map(ids.map((id, node) => [id, node]))
  const parentOfRow = Int32Array.from(links, ({ parentId }) => numberOf.get(parentId)!)
  const childOfRow = Int32Array.from(links, ({ childId }) => numberOf.get(childId)!)
  const rows = Int32Array.from(links, (_, row) => row).sort(
    (a, b) => childOfRow[a] - childOfRow[b] || parentOfRow[a] - parentOfRow[b] || a - b
  )
  const offsets = new Int32Array(ids.length + 1)
  for (const child of childOfRow) offsets[child + 1]++
  for (let node = 0; node < ids.length; node++) offsets[node + 1] += offsets[node]
  return { ids, offsets, rows, parentOfRow }
}

/** Tarjan's strongly connected components with an explicit stack, on a subset of the persons. */
class ComponentSearch {
  readonly #network: LinkNetwork
  /** Which call a person takes part in; others are invisible to it. */
  readonly #scope: Int32Array
  readonly #group: Int32Array
  readonly #visit: Int32Array
  readonly #low: Int32Array
  readonly #nextEdge: Int32Array
  #scopes = 0
  #groups = 0

  constructor(network: LinkNetwork) {
    const count = network.ids.length
    this.#network = network
    this.#scope = new Int32Array(count)
    this.#group = new Int32Array(count)
    this.#visit = new Int32Array(count)
    this.#low = new Int32Array(count)
    this.#nextEdge = new Int32Array(count)
  }

  sameGroup(a: number, b: number): boolean {
    return this.#group[a] === this.#group[b]
  }

  /** The groups of `nodes` in which somebody is their own ancestor. */
  cyclicGroups(nodes: readonly number[]): number[][] {
    const { offsets, rows, parentOfRow } = this.#network
    const scope = ++this.#scopes
    for (const node of nodes) {
      this.#scope[node] = scope
      this.#group[node] = 0
      this.#visit[node] = 0
      this.#nextEdge[node] = offsets[node]
    }
    const found: number[][] = []
    const open: number[] = []
    const trail: number[] = []
    let visits = 0

    for (const start of nodes) {
      if (this.#visit[start] !== 0) continue
      trail.push(start)
      while (trail.length > 0) {
        const node = trail[trail.length - 1]
        if (this.#visit[node] === 0) {
          this.#visit[node] = this.#low[node] = ++visits
          open.push(node)
        }
        if (this.#nextEdge[node] < offsets[node + 1]) {
          const parent = parentOfRow[rows[this.#nextEdge[node]++]]
          if (this.#scope[parent] !== scope || this.#group[parent] !== 0) continue
          if (this.#visit[parent] === 0) trail.push(parent)
          else this.#low[node] = Math.min(this.#low[node], this.#visit[parent])
          continue
        }
        trail.pop()
        if (trail.length > 0) {
          const child = trail[trail.length - 1]
          this.#low[child] = Math.min(this.#low[child], this.#low[node])
        }
        if (this.#low[node] !== this.#visit[node]) continue
        const members: number[] = []
        const group = ++this.#groups
        let member: number
        do {
          member = open.pop()!
          this.#group[member] = group
          members.push(member)
        } while (member !== node)
        if (members.length > 1 || this.#isOwnParent(node)) found.push(members)
      }
    }
    return found
  }

  /** Breadth-first from the parent back to the child, inside their group. */
  shortestCycle(child: number, parent: number): string[] {
    const { ids, offsets, rows, parentOfRow } = this.#network
    const cameFrom = new Map<number, number>([[parent, parent]])
    const queue = [parent]
    for (let next = 0; next < queue.length && !cameFrom.has(child); next++) {
      const node = queue[next]
      for (let at = offsets[node]; at < offsets[node + 1]; at++) {
        const above = parentOfRow[rows[at]]
        if (cameFrom.has(above) || !this.sameGroup(above, child)) continue
        cameFrom.set(above, node)
        queue.push(above)
      }
    }
    const downwards: string[] = []
    for (let node = child; node !== parent;) {
      node = cameFrom.get(node)!
      downwards.push(ids[node])
    }
    return [ids[child], ...downwards.reverse()]
  }

  #isOwnParent(node: number): boolean {
    const { offsets, rows, parentOfRow } = this.#network
    for (let at = offsets[node]; at < offsets[node + 1]; at++) {
      if (parentOfRow[rows[at]] === node) return true
    }
    return false
  }
}
