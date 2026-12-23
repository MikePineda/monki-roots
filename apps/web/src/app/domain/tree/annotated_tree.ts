import {
  buildTreeGraph,
  classifyReliability,
  DEFAULT_LEGEND_CUTOFF_YEAR,
  type Reliability,
  type TreeData,
  type TreeGraph,
} from '@monkiroots/shared'
import { yearOfTheDeceased, type YearOf } from './person_year'

/** The indexed tree with what almost every view says about a person, worked out once. */
export interface AnnotatedTree {
  readonly graph: TreeGraph
  /** Known or estimated; nothing about the living. */
  readonly yearOf: YearOf
  readonly reliability: ReadonlyMap<string, Reliability>
  /** The cutoff behind `reliability`. */
  readonly legendCutoffYear: number
}

export function annotateTree(tree: TreeData): AnnotatedTree {
  const graph = buildTreeGraph(tree)
  return {
    graph,
    yearOf: yearOfTheDeceased(graph),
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
