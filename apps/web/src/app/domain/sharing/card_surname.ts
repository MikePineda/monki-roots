import { personIndex, surnameCarriers, surnameThread, type SurnameThread } from '@monkiroots/shared'
import { deceasedYear, type DeceasedYear } from '../surnames/deceased_year'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** How far back one surname goes, from father to child among the dead. */
export interface CardSurname {
  /** Its most frequent spelling. */
  surname: string
  /** Persons of the longest unbroken line. */
  generations: number
  /** The farthest year somebody recorded, as the page of the surnames shows it. */
  earliestYear: DeceasedYear | null
  /** `false` when persons without a year come before that one. */
  isLastDated: boolean
}

/** `null` when no ancestor who died carries it, and for a single one without a year. */
export function cardSurname(
  { graph }: AnnotatedTree,
  viewerId: string,
  key: string
): CardSurname | null {
  const found = surnameCarriers(graph, viewerId, key, { limit: graph.persons.length })
  if (found === null) return null
  let longest: SurnameThread | null = null
  // Whoever is on the line of another carrier starts a shorter one.
  const seen = new Set<string>()
  for (const { personId } of found.carriers) {
    if (seen.has(personId)) continue
    const thread = surnameThread(graph, personId)
    if (thread === null) continue
    for (const step of thread.steps) seen.add(step.personId)
    if (thread.generations > (longest?.generations ?? 0)) longest = thread
  }
  if (longest === null) return null
  const years = longest.steps.map(({ personId }) =>
    deceasedYear(graph.persons[personIndex(graph, personId)])
  )
  const earliestYear = years.filter((year) => year !== null).at(-1) ?? null
  if (longest.generations === 1 && earliestYear === null) return null
  return {
    surname: found.surname,
    generations: longest.generations,
    earliestYear,
    isLastDated: years.at(-1) !== null,
  }
}
