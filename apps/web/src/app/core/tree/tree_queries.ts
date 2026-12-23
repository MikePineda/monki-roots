import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import type {
  AncestorFan,
  AncestorLineView,
  Completeness,
  PedigreeCollapse,
  PersonBrief,
  PersonSheet,
  TreeSummary,
} from './tree_view_models'

export interface LongestLinesView {
  /** Longest first. */
  overall: AncestorLineView[]
  /** Empty when that grandparent is unknown or out of the ranking. */
  byGrandparent: Record<GrandparentBranch, AncestorLineView[]>
}

/** Every question the tree answers: what it needs besides the viewer, and what comes back. */
export interface TreeQuestions {
  summary: { asks: object; answer: TreeSummary }
  longestLines: { asks: { ranking: LineRanking; limit: number }; answer: LongestLinesView }
  person: { asks: { personId: string }; answer: PersonSheet }
  search: { asks: { text: string; limit: number }; answer: PersonBrief[] }
  completeness: { asks: object; answer: Completeness }
  pedigreeCollapse: { asks: object; answer: PedigreeCollapse }
  ancestorFan: { asks: { generations: number }; answer: AncestorFan }
}

export type TreeQueryKind = keyof TreeQuestions

export type TreeQueryInput<K extends TreeQueryKind> = TreeQuestions[K]['asks']

export type TreeAnswer<K extends TreeQueryKind> = TreeQuestions[K]['answer']

export type TreeQuery<K extends TreeQueryKind = TreeQueryKind> = {
  [Kind in K]: { kind: Kind; viewerId: string } & TreeQueryInput<Kind>
}[K]
