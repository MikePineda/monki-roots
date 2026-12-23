import type { GrandparentBranch, LineRanking, TreeFact } from '@monkiroots/shared'
import type {
  AncestorFan,
  AncestorLineView,
  Completeness,
  GrandparentReach,
  PedigreeCollapse,
  PersonBrief,
  PersonSheet,
  TreeSummary,
} from './tree_view_models'

export interface LongestLinesView {
  /** The year the answer calls legend: persons from before it are legendary. */
  legendCutoffYear: number
  /** Longest first. */
  overall: AncestorLineView[]
  /** Empty when that grandparent is unknown or out of the ranking. */
  byGrandparent: Record<GrandparentBranch, AncestorLineView[]>
}

/** Every question the tree answers: what it needs besides the viewer, and what comes back. */
export interface TreeQuestions {
  summary: { asks: object; answer: TreeSummary }
  facts: { asks: object; answer: TreeFact[] }
  grandparentReach: { asks: object; answer: GrandparentReach[] }
  longestLines: { asks: { ranking: LineRanking; limit: number }; answer: LongestLinesView }
  person: { asks: { personId: string }; answer: PersonSheet }
  search: { asks: { text: string; limit: number }; answer: PersonBrief[] }
  completeness: { asks: object; answer: Completeness }
  pedigreeCollapse: { asks: object; answer: PedigreeCollapse }
  ancestorFan: { asks: { generations: number }; answer: AncestorFan }
}

export type TreeQueryKind = keyof TreeQuestions

/** Written as a record so that a missing or an extra kind does not compile. */
const KINDS = {
  summary: true,
  facts: true,
  grandparentReach: true,
  longestLines: true,
  person: true,
  search: true,
  completeness: true,
  pedigreeCollapse: true,
  ancestorFan: true,
} satisfies Record<TreeQueryKind, true>

const KNOWN_KINDS: ReadonlySet<unknown> = new Set(Object.keys(KINDS))

export function isTreeQueryKind(value: unknown): value is TreeQueryKind {
  return KNOWN_KINDS.has(value)
}

export type TreeQueryInput<K extends TreeQueryKind> = TreeQuestions[K]['asks']

export type TreeAnswer<K extends TreeQueryKind> = TreeQuestions[K]['answer']

export type TreeQuery<K extends TreeQueryKind = TreeQueryKind> = {
  [Kind in K]: {
    kind: Kind
    viewerId: string
    /** The tree's own; the default of the genealogy core without it. */
    legendCutoffYear?: number
  } & TreeQueryInput<Kind>
}[K]
