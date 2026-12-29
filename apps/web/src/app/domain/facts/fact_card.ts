import type { FactPerson, FeedFact, TreeFact } from '@monkiroots/shared'
import { centuryText } from '../century'
import { countryName } from '../fan/country_name'
import type { Language } from '../language'
import { LARGEST_IN_FIGURES, numberInWords } from '../number_in_words'
import { LOCALES, numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { pluralKey } from '../plural_key'
import { factPhrase } from '../tree/fact_phrase'
import { yearText } from '../year_text'
import {
  toFan,
  toMap,
  toLineEnds,
  toPerson,
  toSearch,
  toSurname,
  toThread,
  type FactDestination,
} from './fact_destination'
import { roundedDistance } from './rounded_distance'
import type { ViewerSides } from '../tree/branch_words'

/** The numbers behind a sentence, when one sentence cannot hold them. */
export interface FactTable {
  /** Key of its name. */
  label: string
  /** Keys. */
  columns: string[]
  rows: string[][]
}

/** One fact of the feed, ready to be said. */
export interface FactCard {
  kind: FeedFact['kind']
  /** Key. */
  title: string
  /** The number of the sentence on its own, for the eye. */
  figure: string | NestedPhrase | null
  sentence: NestedPhrase
  table: FactTable | null
  destination: FactDestination
}

type Told = Omit<FactCard, 'kind' | 'title' | 'table'> & { name: string; table?: FactTable }

/** What a sentence calls somebody. */
type CallPerson = (person: FactPerson) => string | NestedPhrase

/**
 * Every fact in words. One of a kind nobody has worded yet is left out.
 * `call` is for sentences that leave the app, where not everybody has a name.
 */
export function factCards(
  facts: readonly FeedFact[],
  slug: string,
  language: Language,
  call: CallPerson = ({ name }) => name,
  sides: ViewerSides = 'recorded'
): FactCard[] {
  return facts.flatMap((fact) => {
    const told = tell(fact, slug, language, call, sides)
    if (told === null) return []
    const { name, table = null, ...card } = told
    return [{ ...card, kind: fact.kind, title: `facts.${name}.title`, table }]
  })
}

/** Records are worded as what the tree says: a wrong date makes a record easily. */
function tell(
  fact: FeedFact,
  slug: string,
  language: Language,
  call: CallPerson,
  sides: ViewerSides
): Told | null {
  const number = (value: number) => numberText(value, language)
  const century = (value: number) => centuryText(value, language)
  const country = (code: string) => countryName(code, language)
  const year = (value: number) => yearText({ year: value, isEstimate: false }, language)
  const years = (count: number) =>
    phrase(`fan.age${count === 1 ? 'One' : ''}`, { count: number(count) })
  const counted = (name: string, count: number, params: NestedPhrase['params'] = {}) =>
    phrase(pluralKey(`facts.${name}`, count, language), { count: number(count), ...params })

  /** The sentences of the cover, with whatever a person is called here. */
  const covered = (told: TreeFact, person: FactPerson | null) => {
    const { key, params } = factPhrase(told, language, sides)
    return phrase(key, { ...params, ...(person && { name: call(person) }) })
  }

  switch (fact.kind) {
    case 'oldest_ancestor': {
      const { person } = fact
      const said = year(fact.year.year)
      return {
        name: 'oldestAncestor',
        figure: yearText(fact.year, language),
        sentence: phrase('facts.oldestAncestor.text', {
          name: call(person),
          year: fact.year.isEstimate ? phrase('facts.about', { year: said }) : said,
        }),
        destination: toPerson(slug, person),
      }
    }
    case 'longest_lived_ancestor':
      return {
        name: 'longestLived',
        figure: years(fact.age),
        sentence: counted(`longestLived${unsourced(fact)}`, fact.age, { name: call(fact.person) }),
        destination: toPerson(slug, fact.person),
      }
    case 'most_repeated_given_name':
      return {
        name: 'repeatedName',
        figure: number(fact.count),
        sentence: factPhrase(fact, language),
        destination: toSearch(slug, fact.givenName),
      }
    case 'ancestors_reached_by_several_paths':
      return {
        name: 'severalPaths',
        figure: numberInWords(fact.pathCount, language),
        sentence:
          fact.pathCount <= LARGEST_IN_FIGURES
            ? covered(fact, fact.person)
            : counted('severalPaths', fact.count, {
                name: call(fact.person),
                paths: numberInWords(fact.pathCount, language),
              }),
        destination: toPerson(slug, fact.person),
      }
    case 'deepest_line_by_grandparent':
      return {
        name: 'deepestLine',
        figure: number(fact.generations),
        sentence: covered(fact, fact.grandparent),
        destination: toThread(slug, fact.branch),
      }
    case 'youngest_parent':
    case 'oldest_parent': {
      const name = fact.kind === 'youngest_parent' ? 'youngestParent' : 'oldestParent'
      return {
        name,
        figure: years(fact.age),
        sentence: phrase(`facts.${name}${unsourced(fact)}.text`, {
          name: call(fact.parent),
          child: call(fact.child),
          age: number(fact.age),
          year: year(fact.year),
        }),
        destination: toPerson(slug, fact.parent),
      }
    }
    case 'largest_family': {
      const { father, mother } = fact
      const parent = father ?? mother
      if (parent === null) return null
      const children = number(fact.children)
      return {
        name: 'largestFamily',
        figure: children,
        sentence:
          father && mother
            ? phrase('facts.largestFamily.both', {
                ...{ father: call(father), mother: call(mother), children },
              })
            : phrase('facts.largestFamily.one', { name: call(parent), children }),
        destination: toPerson(slug, parent),
      }
    }
    case 'given_name_handed_down':
      return {
        name: 'handedDown',
        figure: number(fact.generations),
        sentence: phrase('facts.handedDown.text', {
          ...{ name: fact.givenName, first: call(fact.first), last: call(fact.last) },
          generations: number(fact.generations),
        }),
        destination: toPerson(slug, fact.first),
      }
    case 'born_on_the_viewers_day': {
      const day = dayText(fact, language)
      return {
        name: 'sameDay',
        figure: day,
        sentence: counted('sameDay', fact.count, {
          ...{ day, name: call(fact.person), year: year(fact.year) },
        }),
        destination: toPerson(slug, fact.person),
      }
    }
    case 'born_and_died_in_different_countries': {
      const { bornIn, diedIn, count } = fact.mostFrequent
      return {
        name: 'changedCountry',
        figure: number(fact.count),
        sentence: counted('changedCountry', fact.count, {
          ...{ from: country(bornIn), to: country(diedIn), times: number(count) },
        }),
        destination: toMap(slug),
      }
    }
    case 'century_with_most_ancestors':
      return {
        name: 'busiestCentury',
        figure: number(fact.count),
        sentence: phrase('facts.busiestCentury.text', {
          count: number(fact.count),
          dated: number(fact.datedAncestors),
          century: century(fact.century),
        }),
        destination: toFan(slug, 'century'),
      }
    case 'parent_age_by_century': {
      const { centuries } = fact
      const first = centuries.at(0)
      const last = centuries.at(-1)
      if (first === undefined || last === undefined) return null
      const age = ({ averageAge }: typeof first) => number(Math.round(averageAge))
      return {
        name: 'parentAge',
        figure: null,
        sentence:
          centuries.length === 1
            ? phrase('facts.parentAge.single', { age: age(first), century: century(first.century) })
            : phrase('facts.parentAge.several', {
                ...{ firstAge: age(first), first: century(first.century) },
                ...{ lastAge: age(last), last: century(last.century) },
              }),
        table: {
          label: 'facts.parentAge.table',
          columns: ['facts.parentAge.century', 'facts.parentAge.age', 'facts.parentAge.births'],
          rows: centuries.map((row) => [century(row.century), age(row), number(row.births)]),
        },
        destination: toFan(slug, 'century'),
      }
    }
    case 'known_ancestors_by_generation': {
      const { lastComplete, firstSparse } = fact
      const which = lastComplete && firstSparse ? 'both' : lastComplete ? 'complete' : 'sparse'
      if (lastComplete === null && firstSparse === null) return null
      const nearest = lastComplete ?? firstSparse!
      return {
        name: 'knownGenerations',
        figure: phrase('facts.knownGenerations.figure', { generation: number(nearest.generation) }),
        sentence: phrase(`facts.knownGenerations.${which}`, {
          ...(lastComplete && { complete: number(lastComplete.generation) }),
          ...(firstSparse && {
            sparse: number(firstSparse.generation),
            known: numberInWords(firstSparse.known, language),
            expected: numberInWords(firstSparse.expected, language),
          }),
        }),
        destination: toLineEnds(slug),
      }
    }
    case 'titled_ancestors':
      return {
        name: 'titled',
        figure: number(fact.count),
        sentence: fact.mostFrequent
          ? phrase('facts.titled.shared', {
              count: number(fact.count),
              title: fact.mostFrequent.title,
              times: number(fact.mostFrequent.count),
            })
          : counted('titled', fact.count),
        destination: toThread(slug, null),
      }
    case 'most_common_occupation':
      return {
        name: 'occupation',
        figure: number(fact.count),
        sentence: phrase('facts.occupation.text', {
          ...{ count: number(fact.count), occupation: fact.occupation },
        }),
        destination: toFan(slug, 'grandparent'),
      }
    case 'countries_of_origin': {
      const [most] = fact.top
      if (most === undefined) return null
      return {
        name: 'countries',
        figure: number(fact.countries),
        sentence: counted('countries', fact.countries, { country: country(most.countryCode) }),
        ...(fact.countries > 1 && {
          table: {
            label: 'facts.countries.table',
            columns: ['facts.countries.country', 'facts.countries.ancestors'],
            rows: fact.top.map((row) => [country(row.countryCode), number(row.ancestors)]),
          },
        }),
        destination: toMap(slug),
      }
    }
    case 'farthest_birthplace': {
      const distance = number(roundedDistance(fact.kilometres))
      return {
        name: 'farthest',
        figure: phrase('facts.farthest.figure', { distance }),
        sentence: phrase('facts.farthest.text', { distance, name: call(fact.person) }),
        destination: toPerson(slug, fact.person),
      }
    }
    case 'most_common_surname':
      return {
        name: 'surname',
        figure: number(fact.count),
        sentence: phrase('facts.surname.text', {
          ...{ count: number(fact.count), surname: fact.surname },
        }),
        destination: toSurname(slug, fact.surname),
      }
    default:
      // Does not compile when a kind has no words above. At run time the worker
      // of a newer version may know one that this page does not.
      fact satisfies never
      return null
  }
}

/** A record that nobody with a source could hold says so. */
function unsourced({ documented }: { documented?: boolean }): 'Unsourced' | '' {
  return documented === false ? 'Unsourced' : ''
}

function phrase(key: string, params: NestedPhrase['params'] = {}): NestedPhrase {
  return { key, params }
}

/** "15 de junio", "June 15". The year is a leap one, for those born on 29 February. */
function dayText({ month, day }: { month: number; day: number }, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...{ day: 'numeric', month: 'long', timeZone: 'UTC' },
  }).format(Date.UTC(2000, month - 1, day))
}
