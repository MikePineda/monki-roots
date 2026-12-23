import { surnameCarriers } from '@monkiroots/shared'
import { deceasedYear, type DeceasedYear } from '../surnames/deceased_year'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { deceasedCarriers, type DeceasedCarrier } from './deceased_carriers'

/** How far back one surname goes, from father to child among the dead. */
export interface CardSurname {
  /** Its most frequent spelling. */
  surname: string
  /** Persons of the longest line that nobody living interrupts. */
  generations: number
  /** The farthest year somebody recorded, as the page of the surnames shows it. */
  earliestYear: DeceasedYear | null
  /** `false` when persons without a year come before that one. */
  isLastDated: boolean
  /** Somebody of that line is legendary. */
  hasLegend: boolean
}

/**
 * `key` is that of the page, and `tree` the tree of the page. `null` when no ancestor
 * who died carries the surname, and for a single one without a year.
 */
export function cardSurname(
  { graph, reliability }: AnnotatedTree,
  viewerId: string,
  key: string
): CardSurname | null {
  const found = surnameCarriers(graph, viewerId, key, { limit: graph.persons.length })
  if (found === null) return null
  const spellings = new Set<string>()
  let longest: DeceasedCarrier[] = []
  // Whoever is on the line of another carrier starts a shorter one.
  const seen = new Set<string>()
  for (const { personId } of found.carriers) {
    if (seen.has(personId)) continue
    // Somebody alive ends the line, and the next one dead starts another when their turn comes.
    const line = deceasedCarriers(graph, personId).filter(({ step }, at) => step === at)
    for (const { person, surname } of line) {
      seen.add(person.id)
      spellings.add(surname)
    }
    if (isBetter(line, longest)) longest = line
  }
  const years = longest.map(({ person }) => deceasedYear(person))
  const earliestYear = years.filter((year) => year !== null).at(-1) ?? null
  if (longest.length === 0 || (longest.length === 1 && earliestYear === null)) return null
  return {
    surname: found.spellings.find((spelling) => spellings.has(spelling))!,
    generations: longest.length,
    earliestYear,
    isLastDated: years.at(-1) !== null,
    hasLegend: longest.some(({ person }) => reliability.get(person.id) === 'legendary'),
  }
}

/** The longer one; of two equally long, the first that somebody dated. */
function isBetter(line: DeceasedCarrier[], other: DeceasedCarrier[]): boolean {
  const isDated = (one: DeceasedCarrier[]) =>
    one.some(({ person }) => deceasedYear(person) !== null)
  return line.length === other.length
    ? isDated(line) && !isDated(other)
    : line.length > other.length
}
