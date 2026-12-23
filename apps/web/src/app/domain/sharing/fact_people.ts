import type { FactPerson, FeedFact } from '@monkiroots/shared'

/** Everybody a fact names. */
export function factPeople(fact: FeedFact): FactPerson[] {
  switch (fact.kind) {
    case 'oldest_ancestor':
    case 'longest_lived_ancestor':
    case 'ancestors_reached_by_several_paths':
    case 'born_on_the_viewers_day':
    case 'farthest_birthplace':
      return [fact.person]
    case 'youngest_parent':
    case 'oldest_parent':
      return [fact.parent, fact.child]
    case 'given_name_handed_down':
      return [fact.first, fact.last]
    case 'largest_family':
      return [fact.father, fact.mother].filter((person) => person !== null)
    case 'deepest_line_by_grandparent':
      return fact.grandparent === null ? [] : [fact.grandparent]
    case 'most_repeated_given_name':
    case 'born_and_died_in_different_countries':
    case 'century_with_most_ancestors':
    case 'parent_age_by_century':
    case 'known_ancestors_by_generation':
    case 'titled_ancestors':
    case 'most_common_occupation':
    case 'countries_of_origin':
    case 'most_common_surname':
      return []
    default:
      // Does not compile when a kind is missing above. At run time a newer
      // worker may know one that this page does not: it has no card either.
      fact satisfies never
      return []
  }
}
