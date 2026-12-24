import type { AncestorLine } from '../genealogy/longest_lines.ts'
import { personIndex } from '../genealogy/tree_graph.ts'
import type { AnnotatedTree } from './annotated_tree.ts'
import { linePersonView, type LinePersonView } from './line_person_view.ts'

export interface AncestorLineView {
  /** From the viewer up to the last known person. */
  persons: LinePersonView[]
  /** Generations above the viewer. */
  generations: number
  /** Best known year of the last person, never an estimate. */
  lastYear: number | null
  /** Position in `persons` of the first legendary one; `null` when the whole line holds. */
  legendStartsAt: number | null
}

export function ancestorLineView(tree: AnnotatedTree, line: AncestorLine): AncestorLineView {
  const persons = line.personIds.map((id, generation) =>
    linePersonView(tree, personIndex(tree.graph, id), generation)
  )
  const legend = persons.findIndex(({ reliability }) => reliability === 'legendary')
  return {
    persons,
    generations: line.generations,
    lastYear: line.lastYear,
    legendStartsAt: legend === -1 ? null : legend,
  }
}
