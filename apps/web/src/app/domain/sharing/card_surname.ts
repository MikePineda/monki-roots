import {
  ancestorGenerations,
  isRecorded,
  NO_PERSON,
  paternalSurname,
  type Person,
  personIndex,
  surnameCarriers,
  type TreeGraph,
} from '@monkiroots/shared'
import { deceasedYear, type DeceasedYear } from '../surnames/deceased_year'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** How far back one surname goes, from father to father. */
export interface CardSurname {
  /** As the farthest carrier of the line has it. */
  surname: string
  /** Recorded steps of the longest line, with those whose surname nobody recorded. */
  generations: number
  /** The farthest year somebody recorded for a carrier, as the page of the surnames shows it. */
  earliestYear: DeceasedYear | null
  /** `false` when a carrier without a year comes before that one. */
  isLastDated: boolean
  /** A carrier of that line is legendary. */
  hasLegend: boolean
}

/**
 * `graph` has no surname of the living, so they are like the dead without one: a step of
 * the line, which another surname ends. If they ended it, or counted when the others do
 * not, this card next to the list of surnames would say who is alive. `null` without a
 * carrier, and for a line of one without a year.
 */
export function cardSurname(
  { graph, reliability }: AnnotatedTree,
  viewerId: string,
  key: string
): CardSurname | null {
  const found = surnameCarriers(graph, viewerId, key, { limit: graph.persons.length })
  if (found === null) return null
  const spellings = new Map(found.carriers.map(({ personId, surname }) => [personId, surname]))
  const longest = longestLine(graph, viewerId, spellings)
  const carriers = longest.filter(({ id }) => spellings.has(id))
  const years = carriers.map((person) => deceasedYear(graph, person))
  const earliestYear = years.filter((year) => year !== null).at(-1) ?? null
  if (longest.length === 1 && earliestYear === null) return null
  return {
    surname: spellings.get(carriers.at(-1)!.id)!,
    generations: longest.length,
    earliestYear,
    isLastDated: years.at(-1) !== null,
    hasLegend: carriers.some(({ id }) => reliability.get(id) === 'legendary'),
  }
}

/** Each line ends with the farthest carrier: beyond, nothing says that the surname goes on. */
function longestLine(
  graph: TreeGraph,
  viewerId: string,
  carriers: ReadonlyMap<string, string>
): Person[] {
  const { persons, fatherOf } = graph
  const isStep = ({ id }: Person) => carriers.has(id) || paternalSurname(graph, id) === null
  let longest: Person[] = []
  // Whoever is on the line of somebody nearer starts a shorter one.
  const seen = new Set<string>([viewerId])
  for (const id of ancestorGenerations(graph, viewerId).keys()) {
    let row = personIndex(graph, id)
    // A line starts at somebody the tree has a record of.
    if (seen.has(id) || !isRecorded(graph, row)) continue
    const steps: Person[] = []
    let end = 0
    while (row !== NO_PERSON && isStep(persons[row])) {
      seen.add(persons[row].id)
      steps.push(persons[row])
      if (carriers.has(persons[row].id)) end = steps.length
      row = fatherOf[row]
    }
    const line = steps.slice(0, end)
    if (isBetter(graph, line, longest, carriers)) longest = line
  }
  return longest
}

/** The longer one; of two equally long, the first with a year for one of the carriers. */
function isBetter(
  graph: TreeGraph,
  line: Person[],
  other: Person[],
  carriers: ReadonlyMap<string, string>
): boolean {
  const isDated = (one: Person[]) =>
    one.some((person) => carriers.has(person.id) && deceasedYear(graph, person) !== null)
  return line.length === other.length
    ? isDated(line) && !isDated(other)
    : line.length > other.length
}
