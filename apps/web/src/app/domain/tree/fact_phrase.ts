import type { TreeFact } from '@monkiroots/shared'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { Phrase } from '../phrase'
import { pluralKey } from '../plural_key'
import { yearText } from '../year_text'
import { branchWord, type ViewerSides } from './branch_words'

/** From here on the exact number of paths says less than "more than a million". */
export const TOO_MANY_PATHS = 1_000_000n

/** The sentence that tells a fact. */
export function factPhrase(
  fact: TreeFact,
  language: Language,
  sides: ViewerSides = 'recorded'
): Phrase {
  const number = (value: number | bigint) => numberText(value, language)
  switch (fact.kind) {
    case 'oldest_ancestor':
      return {
        key: 'fact.oldestAncestor',
        params: { name: fact.person.name, year: yearText(fact.year, language) },
      }
    case 'longest_lived_ancestor':
      return {
        key: pluralKey(
          fact.documented === false ? 'fact.longestLivedUnsourced' : 'fact.longestLived',
          fact.age,
          language
        ),
        params: { name: fact.person.name, count: number(fact.age) },
      }
    case 'most_repeated_given_name':
      return {
        key: pluralKey('fact.repeatedName', fact.count, language),
        params: { name: fact.givenName, count: number(fact.count) },
      }
    case 'ancestors_reached_by_several_paths': {
      const isTooMany = fact.pathCount > TOO_MANY_PATHS
      return {
        key: pluralKey(
          `fact.${isTooMany ? 'countlessPaths' : 'severalPaths'}`,
          fact.count,
          language
        ),
        params: {
          name: fact.person.name,
          count: number(fact.count),
          ...(!isTooMany && { paths: number(fact.pathCount) }),
        },
      }
    }
    case 'deepest_line_by_grandparent':
      // Never one: a grandparent is two generations away.
      return {
        key: `fact.deepestLine.${fact.grandparent ? 'named' : 'unnamed'}.${branchWord(fact.branch, sides)}`,
        params: {
          count: number(fact.generations),
          ...(fact.grandparent && { name: fact.grandparent.name }),
        },
      }
  }
}
