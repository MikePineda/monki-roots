import { personIndex, type AncestorLine } from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { personBrief, type PersonBrief } from './person_brief'

export interface AncestorLineView {
  /** From the viewer up to the last known person. */
  persons: PersonBrief[]
  /** Generations above the viewer. */
  generations: number
  /** Best known year of the last person, never an estimate. */
  lastYear: number | null
  /** Position in `persons` of the first legendary one; `null` when the whole line holds. */
  legendStartsAt: number | null
}

export function ancestorLineView(tree: AnnotatedTree, line: AncestorLine): AncestorLineView {
  const persons = line.personIds.map((id) => personBrief(tree, personIndex(tree.graph, id)))
  const legend = persons.findIndex(({ reliability }) => reliability === 'legendary')
  return {
    persons,
    generations: line.generations,
    lastYear: line.lastYear,
    legendStartsAt: legend === -1 ? null : legend,
  }
}
