import {
  datedYear,
  kinshipLabel,
  type EstimatedYear,
  type Kinship,
  type KinshipLocale,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { personBrief, type PersonBrief } from './person_brief'

/** A person as one step of a line. */
export interface LinePersonView extends PersonBrief {
  /** Only years of their own; an estimate when somebody wrote "about". */
  birth: EstimatedYear | null
  death: EstimatedYear | null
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
  const kinship: Kinship =
    generation === 0
      ? { kind: 'self' }
      : // The label uses neither the side nor the branches.
        { kind: 'ancestor', generations: generation, side: 'both', grandparentBranches: 0 }
  return {
    ...personBrief(tree, row),
    birth: datedYear({ ...person, death: null }),
    death: datedYear({ ...person, birth: null }),
    birthCountry: place?.countryCode ?? null,
    kinship: {
      es: kinshipLabel(kinship, person.gender, 'es'),
      en: kinshipLabel(kinship, person.gender, 'en'),
    },
  }
}
