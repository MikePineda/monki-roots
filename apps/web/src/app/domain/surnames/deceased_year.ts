import type { EstimatedYear, Person, TreeGraph } from '@monkiroots/shared'
import { recordedAbout } from '../timeline/recorded_about'
import { credibleYearOf } from '../tree/person_year'

export interface DeceasedYear extends EstimatedYear {
  /** What happened in it: with a death alone, the person is older than the year says. */
  event: 'birth' | 'death'
}

/**
 * The credible year somebody recorded for a dead person, birth before death; an estimate when
 * they wrote "about", "before" or a range. Nothing about the living, also when the
 * snapshot dates them.
 */
export function deceasedYear(graph: TreeGraph, person: Person): DeceasedYear | null {
  const { living, birth, death } = person
  if (living) return null
  const born = credibleYearOf(graph, person, 'birth')
  if (born !== null) return { year: born, isEstimate: recordedAbout(birth), event: 'birth' }
  const died = credibleYearOf(graph, person, 'death')
  return died === null ? null : { year: died, isEstimate: recordedAbout(death), event: 'death' }
}
