import { personIndex, type KinshipLocale } from '@monkiroots/shared'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import type { PersonRef } from '../tree/person_ref'
import { deceasedYear, type DeceasedYear } from './deceased_year'
import { shownPersonRef } from './shown_person_ref'

/** Somebody who carries a surname, ready to be listed. */
export interface SurnamePerson extends PersonRef {
  /** 0 is the viewer. */
  generation: number
  /** By that generation: "bisabuelo". */
  kinship: Record<KinshipLocale, string>
  /** One that somebody recorded, an estimate when it says "about". Always `null` for the living. */
  year: DeceasedYear | null
  /** Never for the living. */
  legendary: boolean
}

export function surnamePerson(
  tree: AnnotatedTree,
  personId: string,
  generation: number
): SurnamePerson {
  const person = tree.graph.persons[personIndex(tree.graph, personId)]
  return {
    ...shownPersonRef(person),
    generation,
    kinship: ancestorKinship(generation, person.gender),
    year: deceasedYear(tree.graph, person),
    legendary: !person.living && tree.reliability.get(person.id) === 'legendary',
  }
}
