import { eventCountry } from '../genealogy/event_country.ts'
import type { KinshipLocale } from '../genealogy/kinship_label.ts'
import { ancestorKinship } from './ancestor_kinship.ts'
import type { AnnotatedTree } from './annotated_tree.ts'
import { personBrief, type PersonBrief } from './person_brief.ts'

/** A person as one step of a line. */
export interface LinePersonView extends PersonBrief {
  /** Country code of the place of birth. */
  birthCountry: string | null
  /**
   * What they are to the viewer by this line. A person reached by several
   * lines can be nearer by another one, which is what the person sheet says.
   */
  kinship: Record<KinshipLocale, string>
}

export function linePersonView(
  tree: AnnotatedTree,
  row: number,
  generation: number
): LinePersonView {
  const person = tree.graph.persons[row]
  return {
    ...personBrief(tree, row),
    birthCountry: eventCountry(tree.graph, person.birth)?.countryCode ?? null,
    kinship: ancestorKinship(generation, person.gender),
  }
}
