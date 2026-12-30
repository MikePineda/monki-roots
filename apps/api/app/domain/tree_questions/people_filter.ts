import { credibleYearOf, eventCountry, foldName, writtenPlace } from '@monkiroots/shared'
import type { Gender, Reliability } from '@monkiroots/shared'
import type { ExploredTree } from '#domain/tree_questions/explored_tree'
import { isWithin } from '#domain/tree_questions/number_range'
import type { NumberRange } from '#domain/tree_questions/number_range'
import { agesAtBirths, measureOf } from '#domain/tree_questions/person_measures'

/** What a person has to be; whatever is left out does not matter. */
export interface PeopleFilter {
  born?: NumberRange
  died?: NumberRange
  /** ISO 3166-1 alpha-2, in capitals. */
  birthCountry?: string
  deathCountry?: string
  /** Whole words, without case or accents. */
  surname?: string
  givenName?: string
  gender?: Gender
  lifespan?: NumberRange
  children?: NumberRange
  /** Their age when some child was born. */
  ageAtChild?: NumberRange
  reliability?: Reliability
  /** Ids of those with a portrait that may be shown, and whether to be one of them. */
  portrait?: { shown: ReadonlySet<string>; wanted: boolean }
  /** Whether the birthplace is one that nobody can believe. */
  doubtfulBirthplace?: boolean
  /** Whether whoever keeps the tree gave the country of the birthplace. */
  correctedBirthplace?: boolean
}

/** By graph position. Each condition is asked only of those who pass the ones before. */
export function peopleMatching(
  { annotated, graph }: ExploredTree,
  filter: PeopleFilter
): (row: number) => boolean {
  const checks: ((row: number) => boolean)[] = []
  const { persons } = graph
  const { born, died, birthCountry, deathCountry, gender, reliability } = filter
  const { lifespan, children, ageAtChild, portrait } = filter
  const { doubtfulBirthplace, correctedBirthplace } = filter

  const birthplaceOf = (row: number) => writtenPlace(graph, persons[row].birth)

  if (gender !== undefined) checks.push((row) => persons[row].gender === gender)
  if (born) checks.push((row) => isWithin(credibleYearOf(graph, persons[row], 'birth'), born))
  if (died) checks.push((row) => isWithin(credibleYearOf(graph, persons[row], 'death'), died))
  if (reliability !== undefined) {
    checks.push((row) => annotated.reliability.get(persons[row].id) === reliability)
  }
  if (portrait) {
    checks.push((row) => portrait.shown.has(persons[row].id) === portrait.wanted)
  }
  if (children) checks.push((row) => isWithin(measureOf(graph, row, 'children'), children))
  if (lifespan) checks.push((row) => isWithin(measureOf(graph, row, 'lifespan'), lifespan))
  if (birthCountry !== undefined) {
    checks.push((row) => eventCountry(graph, persons[row].birth)?.countryCode === birthCountry)
  }
  if (deathCountry !== undefined) {
    checks.push((row) => eventCountry(graph, persons[row].death)?.countryCode === deathCountry)
  }
  if (doubtfulBirthplace !== undefined) {
    checks.push((row) => (birthplaceOf(row)?.doubtful ?? false) === doubtfulBirthplace)
  }
  if (correctedBirthplace !== undefined) {
    checks.push((row) => (birthplaceOf(row)?.locatedIn !== undefined) === correctedBirthplace)
  }
  if (filter.surname !== undefined) {
    const isIn = wordsIn(filter.surname)
    checks.push((row) => isIn(persons[row].surname))
  }
  if (filter.givenName !== undefined) {
    const isIn = wordsIn(filter.givenName)
    checks.push((row) => isIn(persons[row].givenName))
  }
  if (ageAtChild) {
    checks.push((row) => agesAtBirths(graph, row).some((age) => isWithin(age, ageAtChild)))
  }
  return (row) => checks.every((check) => check(row))
}

function wordsIn(wanted: string): (name: string) => boolean {
  const words = ` ${foldName(wanted)} `
  return (name) => ` ${foldName(name)} `.includes(words)
}
