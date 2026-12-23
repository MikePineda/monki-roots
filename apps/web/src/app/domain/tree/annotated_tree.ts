import {
  buildTreeGraph,
  classifyReliability,
  DEFAULT_LEGEND_CUTOFF_YEAR,
  estimatedYears,
  type EstimatedYear,
  type Reliability,
  type TreeData,
  type TreeGraph,
} from '@monkiroots/shared'

/** The indexed tree with what almost every view says about a person, worked out once. */
export interface AnnotatedTree {
  readonly graph: TreeGraph
  /** Known or estimated year by person id; a person without either is missing. */
  readonly years: ReadonlyMap<string, EstimatedYear>
  readonly reliability: ReadonlyMap<string, Reliability>
  /** The cutoff behind `reliability`. */
  readonly legendCutoffYear: number
}

export function annotateTree(tree: TreeData): AnnotatedTree {
  const graph = buildTreeGraph(tree)
  return {
    graph,
    years: estimatedYears(graph),
    reliability: classifyReliability(graph),
    legendCutoffYear: DEFAULT_LEGEND_CUTOFF_YEAR,
  }
}

/** The same tree judged by another cutoff; the very same object when it is not another. */
export function withLegendCutoff(tree: AnnotatedTree, legendCutoffYear: number): AnnotatedTree {
  if (tree.legendCutoffYear === legendCutoffYear) return tree
  const reliability = classifyReliability(tree.graph, legendCutoffYear)
  return { ...tree, reliability, legendCutoffYear }
}
