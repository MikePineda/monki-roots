import {
  buildTreeGraph,
  classifyReliability,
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
}

export function annotateTree(tree: TreeData): AnnotatedTree {
  const graph = buildTreeGraph(tree)
  return { graph, years: estimatedYears(graph), reliability: classifyReliability(graph) }
}
