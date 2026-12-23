import {
  completeness,
  decodeSnapshot,
  longestLines,
  pedigreeCollapse,
  personIndex,
  type AncestorLine,
  type TreeSnapshot,
} from '@monkiroots/shared'
import { ancestorFan } from '../../domain/tree/ancestor_fan'
import { ancestorLineView } from '../../domain/tree/ancestor_line_view'
import { annotateTree, type AnnotatedTree } from '../../domain/tree/annotated_tree'
import { FamilyRecords } from '../../domain/tree/family_records'
import { buildNameIndex, searchNames, type NameIndex } from '../../domain/tree/name_search'
import { personBrief } from '../../domain/tree/person_brief'
import { personSheet } from '../../domain/tree/person_sheet'
import { treeSummary, type SnapshotFacts } from '../../domain/tree/tree_summary'
import { ViewerPerspective } from '../../domain/tree/viewer_perspective'
import type { LongestLinesView, TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'

type Answers = { [K in TreeQueryKind]: (query: TreeQuery<K>) => TreeAnswer<K> }

/**
 * Answers every question about one snapshot. It knows nothing of threads: the
 * worker and the main-thread fallback both run it.
 */
export class TreeQueryEngine {
  readonly #facts: SnapshotFacts
  readonly #tree: AnnotatedTree
  readonly #names: NameIndex
  #family: FamilyRecords | null = null
  #viewer: ViewerPerspective | null = null

  /** Throws `UnsupportedSnapshotVersionError`, and `UnknownPersonError` for a tree without its root. */
  constructor(snapshot: TreeSnapshot) {
    const { v, treeName, rootPersonId, generatedAt } = snapshot
    this.#tree = annotateTree(decodeSnapshot(snapshot))
    this.#facts = { v, treeName, rootPersonId, generatedAt }
    personIndex(this.#tree.graph, rootPersonId)
    this.#names = buildNameIndex(this.#tree.graph.persons)
  }

  /** Throws `UnknownPersonError`. */
  answer<K extends TreeQueryKind>(query: TreeQuery<K>): TreeAnswer<K> {
    const answer = this.#answers[query.kind] as (query: TreeQuery<K>) => TreeAnswer<K>
    return answer(query)
  }

  readonly #answers: Answers = {
    summary: ({ viewerId }) => treeSummary(this.#tree, this.#facts, viewerId),
    longestLines: ({ viewerId, ranking, limit }) => this.#longestLines(viewerId, ranking, limit),
    person: ({ viewerId, personId }) => {
      this.#family ??= new FamilyRecords(this.#tree.graph)
      return personSheet(this.#tree, this.#family, this.#from(viewerId), personId)
    },
    search: ({ viewerId, text, limit }) =>
      searchNames(this.#names, this.#from(viewerId).distances, text, limit).map((row) =>
        personBrief(this.#tree, row)
      ),
    completeness: ({ viewerId }) => completeness(this.#tree.graph, viewerId),
    pedigreeCollapse: ({ viewerId }) => pedigreeCollapse(this.#tree.graph, viewerId),
    ancestorFan: ({ viewerId, generations }) =>
      ancestorFan(this.#tree.graph, viewerId, generations),
  }

  #longestLines(
    viewerId: string,
    ranking: TreeQuery<'longestLines'>['ranking'],
    limit: number
  ): LongestLinesView {
    const lines = longestLines(this.#tree.graph, viewerId, { ranking, limit })
    const views = (list: AncestorLine[]) => list.map((line) => ancestorLineView(this.#tree, line))
    const { fathersFather, fathersMother, mothersFather, mothersMother } = lines.byGrandparent
    return {
      overall: views(lines.overall),
      byGrandparent: {
        fathersFather: views(fathersFather),
        fathersMother: views(fathersMother),
        mothersFather: views(mothersFather),
        mothersMother: views(mothersMother),
      },
    }
  }

  /** The last viewer is kept: screens ask many things from the same one. */
  #from(viewerId: string): ViewerPerspective {
    if (this.#viewer?.viewerId !== viewerId) {
      this.#viewer = new ViewerPerspective(this.#tree.graph, viewerId)
    }
    return this.#viewer
  }
}
