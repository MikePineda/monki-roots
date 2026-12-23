import type { TreeGraph } from '../tree_graph.ts'

/**
 * Remembers the last answer for each graph, which never changes: several facts
 * ask the same about one viewer. It is forgotten together with the graph.
 */
export function rememberLastViewer<T>(
  read: (graph: TreeGraph, viewerId: string) => T
): (graph: TreeGraph, viewerId: string) => T {
  const lastAnswers = new WeakMap<TreeGraph, { viewerId: string; answer: T }>()
  return (graph, viewerId) => {
    const last = lastAnswers.get(graph)
    if (last?.viewerId === viewerId) return last.answer
    const answer = read(graph, viewerId)
    lastAnswers.set(graph, { viewerId, answer })
    return answer
  }
}
