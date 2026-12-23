import { surnameCarriers, surnameThread, type SurnameThread } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** How far back one surname goes, from father to child among the dead. */
export interface CardSurname {
  /** Its most frequent spelling. */
  surname: string
  /** Persons of the longest unbroken line. */
  generations: number
  /** The farthest year that nobody doubted. */
  earliestYear: number | null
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
  const earliestYear = longest?.earliestDated?.year?.year ?? null
  if (longest === null || (longest.generations === 1 && earliestYear === null)) return null
  return {
    surname: found.surname,
    generations: longest.generations,
    earliestYear,
    isLastDated: longest.earliestDated === longest.earliest,
  }
}
