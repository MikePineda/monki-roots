import {
  NO_PERSON,
  ancestorGenerations,
  personIndex,
  surnameCarriers,
  type Person,
  type SurnameCarrier,
  type TreeGraph,
} from '@monkiroots/shared'
import { deceasedYear, type DeceasedYear } from '../surnames/deceased_year'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** How far back one surname goes, from father to child. */
export interface CardSurname {
  /** The most frequent spelling among the dead. */
  surname: string
  /** Recorded steps of the longest line, alive or not. */
  generations: number
  /** The farthest year somebody recorded for the dead, as the page of the surnames shows it. */
  earliestYear: DeceasedYear | null
  /** `false` when persons without a year come before that one. */
  isLastDated: boolean
  /** Somebody of that line is legendary. */
  hasLegend: boolean
}

/**
 * `key` is that of the page, and `tree` the tree of the page. Somebody alive is a step of
 * the line whatever their field says, because a policy may hide it and a shorter line would
 * tell on them. `null` when no ancestor who died carries the surname, and for a single one
 * without a year.
 */
export function cardSurname(
  { graph, reliability }: AnnotatedTree,
  viewerId: string,
  key: string
): CardSurname | null {
  const found = surnameCarriers(graph, viewerId, key, { limit: graph.persons.length })
  if (found === null) return null
  const carriers = found.carriers.filter(
    ({ personId }) => !graph.persons[personIndex(graph, personId)].living
  )
  if (carriers.length === 0) return null
  const longest = longestLine(graph, viewerId, new Set(carriers.map(({ personId }) => personId)))
  const years = longest.map(deceasedYear)
  const earliestYear = years.filter((year) => year !== null).at(-1) ?? null
  if (longest.length === 1 && earliestYear === null) return null
  return {
    surname: mostFrequentSpelling(carriers, found.spellings),
    generations: longest.length,
    earliestYear,
    isLastDated: years.at(-1) !== null,
    hasLegend: longest.some(({ id, living }) => !living && reliability.get(id) === 'legendary'),
  }
}

/** From father to father through the living and these dead ones, with one of these at least. */
function longestLine(graph: TreeGraph, viewerId: string, dead: ReadonlySet<string>): Person[] {
  const { persons, fatherOf } = graph
  const isStep = ({ id, living }: Person) => living || dead.has(id)
  let longest: Person[] = []
  // Whoever is on the line of somebody nearer starts a shorter one.
  const seen = new Set<string>([viewerId])
  for (const id of ancestorGenerations(graph, viewerId).keys()) {
    if (seen.has(id)) continue
    const line: Person[] = []
    let row = personIndex(graph, id)
    while (row !== NO_PERSON && isStep(persons[row])) {
      seen.add(persons[row].id)
      line.push(persons[row])
      row = fatherOf[row]
    }
    if (line.some(({ id }) => dead.has(id)) && isBetter(line, longest)) longest = line
  }
  return longest
}

/** The longer one; of two equally long, the first that somebody dated. */
function isBetter(line: Person[], other: Person[]): boolean {
  const isDated = (one: Person[]) => one.some((person) => deceasedYear(person) !== null)
  return line.length === other.length
    ? isDated(line) && !isDated(other)
    : line.length > other.length
}

/** `spellings` is the order of the page, for those that are equally frequent. */
function mostFrequentSpelling(carriers: SurnameCarrier[], spellings: readonly string[]): string {
  const countOf = (spelling: string) =>
    carriers.filter(({ surname }) => surname === spelling).length
  return spellings.reduce((most, one) => (countOf(one) > countOf(most) ? one : most))
}
