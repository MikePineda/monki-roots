import type { FactPerson, FeedFact } from '@monkiroots/shared'

export const somebody: FactPerson = { id: 'a', name: 'Quimbo Tarnablix' }
export const other: FactPerson = { id: 'b', name: 'Yortu Vexley' }

/** One of each kind: does not compile when the core learns to tell another. */
export const FACTS: { [Kind in FeedFact['kind']]: Extract<FeedFact, { kind: Kind }> } = {
  oldest_ancestor: {
    kind: 'oldest_ancestor',
    ...{ person: somebody, year: { year: 1100, isEstimate: true } },
  },
  longest_lived_ancestor: { kind: 'longest_lived_ancestor', person: somebody, age: 97 },
  most_repeated_given_name: { kind: 'most_repeated_given_name', givenName: 'Quimbo', count: 9 },
  ancestors_reached_by_several_paths: {
    kind: 'ancestors_reached_by_several_paths',
    ...{ count: 12, person: somebody, pathCount: 4n },
  },
  deepest_line_by_grandparent: {
    kind: 'deepest_line_by_grandparent',
    ...{ branch: 'mothersFather', grandparent: other, generations: 21 },
    // The word is the one of the branch, whichever a spec puts in its place.
    grandparentGender: 'unknown',
  },
  youngest_parent: {
    ...{ kind: 'youngest_parent', parent: somebody, child: other, age: 15, year: 1712 },
  },
  oldest_parent: {
    ...{ kind: 'oldest_parent', parent: somebody, child: other, age: 71, year: 1712 },
  },
  largest_family: { kind: 'largest_family', father: null, mother: other, children: 14 },
  given_name_handed_down: {
    kind: 'given_name_handed_down',
    ...{ givenName: 'Quimbo', generations: 4, first: somebody, last: other },
  },
  born_on_the_viewers_day: {
    kind: 'born_on_the_viewers_day',
    ...{ month: 2, day: 29, count: 2, person: somebody, year: 1712 },
  },
  born_and_died_in_different_countries: {
    kind: 'born_and_died_in_different_countries',
    ...{ count: 7, mostFrequent: { bornIn: 'ES', diedIn: 'MX', count: 5 } },
  },
  century_with_most_ancestors: {
    kind: 'century_with_most_ancestors',
    ...{ century: 18, count: 415, datedAncestors: 1200 },
  },
  parent_age_by_century: {
    kind: 'parent_age_by_century',
    centuries: [
      { century: 17, averageAge: 27.4, births: 40 },
      { century: 19, averageAge: 31.6, births: 1052 },
    ],
  },
  known_ancestors_by_generation: {
    kind: 'known_ancestors_by_generation',
    lastComplete: { generation: 5, known: 32, expected: 32 },
    firstSparse: { generation: 9, known: 81, expected: 512 },
  },
  titled_ancestors: {
    kind: 'titled_ancestors',
    ...{ count: 31, mostFrequent: { title: 'Conde de Vexland', count: 4 } },
  },
  most_common_occupation: { kind: 'most_common_occupation', occupation: 'Molinero', count: 6 },
  countries_of_origin: {
    kind: 'countries_of_origin',
    countries: 5,
    top: [
      { countryCode: 'MX', ancestors: 1210 },
      { countryCode: 'ES', ancestors: 90 },
    ],
  },
  farthest_birthplace: { kind: 'farthest_birthplace', person: somebody, kilometres: 8941.7 },
  most_common_surname: { kind: 'most_common_surname', surname: 'Tarnablix', count: 23 },
}

export const KINDS = Object.keys(FACTS) as FeedFact['kind'][]
