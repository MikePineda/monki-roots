import type { KinshipLocale } from '@monkiroots/shared'
import { ancestorKinship } from './ancestor_kinship'
import type { AnnotatedTree } from './annotated_tree'
import { personBrief, type PersonBrief } from './person_brief'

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
  const placeId = person.birth?.placeId ?? null
  const place = placeId === null ? undefined : tree.graph.placesById.get(placeId)
  return {
    ...personBrief(tree, row),
    birthCountry: place?.countryCode ?? null,
    kinship: ancestorKinship(generation, person.gender),
  }
}
