import {
  ancestorGenerations,
  annotateTree,
  buildNameIndex,
  descendantGenerations,
  FamilyRecords,
  ViewerPerspective,
  withLegendCutoff,
} from '@monkiroots/shared'
import type { AnnotatedTree, NameIndex, TreeData, TreeGraph } from '@monkiroots/shared'
import { QuestionError } from '#domain/tree_questions/question_error'

/** Points of view kept at once: a conversation goes back and forth between a few persons. */
const KEPT_VIEWPOINTS = 4

/** The tree as one person sees it. */
export interface Viewpoint {
  viewerId: string
  perspective: ViewerPerspective
  /** Fewest generations up to each ancestor, by graph position; the viewer is 0. */
  generationsUp: ReadonlyMap<number, number>
}

/**
 * A served snapshot, indexed as the web app does it: the same functions over the
 * same bytes, so it cannot say more than the app. Each part is worked out on first use.
 */
export class ExploredTree {
  readonly annotated: AnnotatedTree
  readonly rootPersonId: string
  #family: FamilyRecords | null = null
  #names: NameIndex | null = null
  readonly #viewpoints = new Map<string, Viewpoint>()

  /** `snapshot` is what was served, with the living already redacted. */
  constructor(snapshot: TreeData, legendCutoffYear: number) {
    this.annotated = withLegendCutoff(annotateTree(snapshot), legendCutoffYear)
    this.rootPersonId = snapshot.rootPersonId
  }

  get graph(): TreeGraph {
    return this.annotated.graph
  }

  get family(): FamilyRecords {
    return (this.#family ??= new FamilyRecords(this.graph))
  }

  get names(): NameIndex {
    return (this.#names ??= buildNameIndex(this.graph.persons))
  }

  /** Throws a `QuestionError` for an id the tree does not have. */
  rowOf(personId: string): number {
    const row = this.graph.indexById.get(personId)
    if (row === undefined) {
      throw new QuestionError(
        'There is no person with that id in this tree. Ids come from search_people.'
      )
    }
    return row
  }

  seenFrom(viewerId: string = this.rootPersonId): Viewpoint {
    this.rowOf(viewerId)
    const viewpoint = this.#viewpoints.get(viewerId) ?? this.#standAt(viewerId)
    // Last in the map is the last one used.
    this.#viewpoints.delete(viewerId)
    this.#viewpoints.set(viewerId, viewpoint)
    for (const oldest of this.#viewpoints.keys()) {
      if (this.#viewpoints.size <= KEPT_VIEWPOINTS) break
      this.#viewpoints.delete(oldest)
    }
    return viewpoint
  }

  /** Fewest generations down to each descendant, by graph position; the person is 0. */
  descendantsOf(personId: string): ReadonlyMap<number, number> {
    this.rowOf(personId)
    return descendantGenerations(this.graph, personId)
  }

  #standAt(viewerId: string): Viewpoint {
    const { graph } = this
    const generationsUp = new Map<number, number>()
    for (const [id, { min }] of ancestorGenerations(graph, viewerId)) {
      generationsUp.set(graph.indexById.get(id)!, min)
    }
    return { viewerId, perspective: new ViewerPerspective(graph, viewerId), generationsUp }
  }
}
