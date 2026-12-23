import { countAncestorPaths, personIndex, type Kinship, type TreeGraph } from '@monkiroots/shared'
import { familyDistances } from './family_distance'
import { ViewerKinship } from './viewer_kinship'

/** What the tree looks like from one person. Each part is worked out on first use. */
export class ViewerPerspective {
  readonly #graph: TreeGraph
  #kinship: ViewerKinship | null = null
  #pathCounts: ReadonlyMap<string, bigint> | null = null
  #distances: Int32Array | null = null

  /** Throws `UnknownPersonError`. */
  constructor(
    graph: TreeGraph,
    readonly viewerId: string
  ) {
    personIndex(graph, viewerId)
    this.#graph = graph
  }

  /** By graph position. */
  kinshipOf(row: number): Kinship {
    this.#kinship ??= new ViewerKinship(this.#graph, this.viewerId)
    return this.#kinship.of(row)
  }

  /** Paths up to that person: 1 for the viewer, 0 for anybody who is not an ancestor. */
  pathsTo(personId: string): bigint {
    this.#pathCounts ??= countAncestorPaths(this.#graph, this.viewerId)
    return this.#pathCounts.get(personId) ?? 0n
  }

  /** Family steps to everybody, by graph position. */
  get distances(): Int32Array {
    this.#distances ??= familyDistances(this.#graph, personIndex(this.#graph, this.viewerId))
    return this.#distances
  }
}
