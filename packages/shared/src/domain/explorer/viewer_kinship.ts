import { ancestorGenerations } from '../genealogy/generations.ts'
import { kinshipFrom } from '../genealogy/kinship.ts'
import type { Kinship } from '../genealogy/kinship.ts'
import { NO_PERSON, personIndex } from '../genealogy/tree_graph.ts'
import type { TreeGraph } from '../genealogy/tree_graph.ts'
import { isHalfSibling } from './half_sibling.ts'

/**
 * The answers of `kinshipFrom`, by graph position and fast enough for a list
 * that changes with every letter: the core walks all the ancestors of each
 * person who is not an ancestor, this one stops as soon as it can.
 */
export class ViewerKinship {
  readonly #graph: TreeGraph
  readonly #viewer: number
  readonly #ancestor: (personId: string) => Kinship
  /** Fewest generations up from the viewer, and down; -1 where there is no line. */
  readonly #up: Int32Array
  readonly #down: Int32Array
  /** 1 for persons who share no ancestor with the viewer: nobody looks there twice. */
  readonly #isApart: Uint8Array
  readonly #known = new Map<number, Kinship>()

  constructor(graph: TreeGraph, viewerId: string) {
    this.#graph = graph
    this.#viewer = personIndex(graph, viewerId)
    this.#ancestor = kinshipFrom(graph, viewerId)
    this.#up = new Int32Array(graph.persons.length).fill(-1)
    for (const [id, { min }] of ancestorGenerations(graph, viewerId)) {
      this.#up[personIndex(graph, id)] = min
    }
    this.#down = generationsDown(graph, this.#viewer)
    this.#isApart = new Uint8Array(graph.persons.length)
  }

  of(row: number): Kinship {
    let kinship = this.#known.get(row)
    if (kinship === undefined) this.#known.set(row, (kinship = this.#workOut(row)))
    return kinship
  }

  /** In the order of the `Kinship` type: the first that holds wins. */
  #workOut(row: number): Kinship {
    const graph = this.#graph
    if (this.#up[row] >= 0) return this.#ancestor(graph.persons[row].id)
    if (this.#down[row] > 0) return { kind: 'descendant', generations: this.#down[row] }

    const parents = this.#nearest([graph.fatherOf[row], graph.motherOf[row]])
    if (parents === 1) return { kind: 'sibling', half: isHalfSibling(graph, this.#viewer, row) }
    if (parents !== null) return { kind: 'ancestorSibling', generations: parents - 1 }

    const { offsets, values } = graph.partnersOf
    const partners = values.subarray(offsets[row], offsets[row + 1])
    if (partners.includes(this.#viewer)) return { kind: 'spouse' }
    const partner = this.#nearest(partners)
    if (partner !== null) return { kind: 'spouseOfAncestor', generations: partner }

    return this.#throughACommonAncestor(row) ?? { kind: 'unrelated' }
  }

  /** Generations up to the nearest ancestor among these persons. */
  #nearest(rows: Iterable<number>): number | null {
    let nearest: number | null = null
    for (const row of rows) {
      if (row === NO_PERSON || this.#up[row] < 1) continue
      if (nearest === null || this.#up[row] < nearest) nearest = this.#up[row]
    }
    return nearest
  }

  /** Fewest steps in total; on a tie, the one nearer to the viewer. */
  #throughACommonAncestor(row: number): Kinship | null {
    const { fatherOf, motherOf } = this.#graph
    const seen = new Set([row])
    let best: { up: number; down: number } | null = null
    let generation = [row]
    for (let down = 0; generation.length > 0; down++) {
      // Whoever comes from here on is farther than what was found.
      if (best !== null && down > best.up + best.down) break
      const next: number[] = []
      for (const person of generation) {
        const up = this.#up[person]
        const steps = best === null ? Infinity : best.up + best.down
        if (up >= 0 && (up + down < steps || (up + down === steps && up < best!.up))) {
          best = { up, down }
        }
        for (const parent of [fatherOf[person], motherOf[person]]) {
          if (parent === NO_PERSON || this.#isApart[parent] === 1 || seen.has(parent)) continue
          seen.add(parent)
          next.push(parent)
        }
      }
      generation = next
    }
    if (best === null) for (const person of seen) this.#isApart[person] = 1
    return best && { kind: 'cousinOrOther', ...best }
  }
}

function generationsDown({ childrenOf, persons }: TreeGraph, from: number): Int32Array {
  const { offsets, values } = childrenOf
  const down = new Int32Array(persons.length).fill(-1)
  down[from] = 0
  const queue = [from]
  for (const person of queue) {
    for (const child of values.subarray(offsets[person], offsets[person + 1])) {
      if (down[child] !== -1) continue
      down[child] = down[person] + 1
      queue.push(child)
    }
  }
  return down
}
