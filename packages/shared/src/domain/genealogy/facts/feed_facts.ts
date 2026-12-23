import type { TreeGraph } from '../tree_graph.ts'
import { bornAndDiedInDifferentCountries } from './born_and_died_in_different_countries.ts'
import type { BornAndDiedInDifferentCountriesFact } from './born_and_died_in_different_countries.ts'
import { bornOnTheViewersDay } from './born_on_the_viewers_day.ts'
import type { BornOnTheViewersDayFact } from './born_on_the_viewers_day.ts'
import { centuryWithMostAncestors } from './century_with_most_ancestors.ts'
import type { CenturyWithMostAncestorsFact } from './century_with_most_ancestors.ts'
import { countriesOfOrigin } from './countries_of_origin.ts'
import type { CountriesOfOriginFact } from './countries_of_origin.ts'
import { farthestBirthplace } from './farthest_birthplace.ts'
import type { FarthestBirthplaceFact } from './farthest_birthplace.ts'
import { givenNameHandedDown } from './given_name_handed_down.ts'
import type { GivenNameHandedDownFact } from './given_name_handed_down.ts'
import { knownAncestorsByGeneration } from './known_ancestors_by_generation.ts'
import type { KnownAncestorsByGenerationFact } from './known_ancestors_by_generation.ts'
import { largestFamily } from './largest_family.ts'
import type { LargestFamilyFact } from './largest_family.ts'
import { mostCommonOccupation } from './most_common_occupation.ts'
import type { MostCommonOccupationFact } from './most_common_occupation.ts'
import { mostCommonSurname } from './most_common_surname.ts'
import type { MostCommonSurnameFact } from './most_common_surname.ts'
import { oldestParent } from './oldest_parent.ts'
import type { OldestParentFact } from './oldest_parent.ts'
import { parentAgeByCentury } from './parent_age_by_century.ts'
import type { ParentAgeByCenturyFact } from './parent_age_by_century.ts'
import { titledAncestors } from './titled_ancestors.ts'
import type { TitledAncestorsFact } from './titled_ancestors.ts'
import { treeFacts } from './tree_facts.ts'
import type { TreeFact } from './tree_facts.ts'
import { youngestParent } from './youngest_parent.ts'
import type { YoungestParentFact } from './youngest_parent.ts'

/** Everything a feed can tell: the facts of the cover and those only a feed has room for. */
export type FeedFact =
  | TreeFact
  | YoungestParentFact
  | OldestParentFact
  | LargestFamilyFact
  | GivenNameHandedDownFact
  | BornOnTheViewersDayFact
  | BornAndDiedInDifferentCountriesFact
  | CenturyWithMostAncestorsFact
  | ParentAgeByCenturyFact
  | KnownAncestorsByGenerationFact
  | TitledAncestorsFact
  | MostCommonOccupationFact
  | CountriesOfOriginFact
  | FarthestBirthplaceFact
  | MostCommonSurnameFact

/** Apart from those of `tree_facts.ts`, on which "the fact of the day" depends. Add at the end. */
const GENERATORS: readonly ((graph: TreeGraph, viewerId: string) => FeedFact | null)[] = [
  youngestParent,
  oldestParent,
  largestFamily,
  givenNameHandedDown,
  bornOnTheViewersDay,
  bornAndDiedInDifferentCountries,
  centuryWithMostAncestors,
  parentAgeByCentury,
  knownAncestorsByGeneration,
  titledAncestors,
  mostCommonOccupation,
  countriesOfOrigin,
  farthestBirthplace,
  mostCommonSurname,
]

/** Every fact this tree can tell the viewer, always in the same order. None names a living person. */
export function feedFacts(graph: TreeGraph, viewerId: string): FeedFact[] {
  const others = GENERATORS.map((generate) => generate(graph, viewerId))
  return [...treeFacts(graph, viewerId), ...others.filter((fact) => fact !== null)]
}
