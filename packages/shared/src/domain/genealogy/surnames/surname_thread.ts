import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { exactYear } from './exact_year.ts'
import type { ExactYear } from './exact_year.ts'
import { surnameOf } from './paternal_surname.ts'
import { paternalSurnames } from './paternal_surnames.ts'
import { shownText } from './shown_text.ts'

export interface SurnameThreadStep {
  personId: string
  /** Empty when the tree has no name for them. */
  name: string
  /** From the viewer (0) up. */
  generation: number
  /** Their whole surname field, which may go on with another one. */
  recorded: string
  year: ExactYear | null
}

/** Why a surname goes no farther up. */
export type SurnameThreadEnd =
  | { reason: 'no_father' }
  /** The father on record is a descendant too, so the tree left that link out. */
  | { reason: 'cycle_cut' }
  | { reason: 'father_without_surname'; fatherId: string }
  | { reason: 'other_surname'; fatherId: string; surname: string }

/** A surname from one person up, father to father. */
export interface SurnameThread {
  /** As the first person writes it. */
  surname: string
  key: string
  /** The first person, their father and so on. Never empty. */
  steps: SurnameThreadStep[]
  /** Persons in the thread, the first one included. */
  generations: number
  /** The last step: the earliest ancestor known to carry it. */
  earliest: SurnameThreadStep
  /** The farthest step with an exact year, which may be below the last one. */
  earliestDated: SurnameThreadStep | null
  /** Different ones, in the order in which they are met. */
  spellings: string[]
  end: SurnameThreadEnd
}

/** How far back the paternal surname of a person goes; `null` without one. */
export function surnameThread(graph: TreeGraph, personId: string): SurnameThread | null {
  return surnameThreadFrom(graph, personIndex(graph, personId), 0)
}

/** The same by graph position, for somebody in that generation of the viewer. */
export function surnameThreadFrom(
  graph: TreeGraph,
  first: number,
  generation: number
): SurnameThread | null {
  const { recorded, wordCounts, bases, keys } = paternalSurnames(graph)
  const surname = surnameOf(graph, first)
  if (surname === null) return null
  const spellings = new Set<string>()
  const steps: SurnameThreadStep[] = []
  let earliestDated: SurnameThreadStep | null = null
  // The graph has no cycles, so the climb always ends.
  let row = first
  for (;;) {
    const person = graph.persons[row]
    const step = {
      personId: person.id,
      name: shownText(person.displayName),
      generation: generation + steps.length,
      recorded: recorded[row]!.text,
      year: exactYear(graph, row),
    }
    steps.push(step)
    if (step.year !== null) earliestDated = step
    // The field of the last one may go on with a second surname.
    spellings.add(recorded[row]!.words.slice(0, wordCounts[first]).join(' '))
    if (bases[row] !== 'father') break
    row = graph.fatherOf[row]
  }
  return {
    surname,
    key: keys[first]!,
    steps,
    generations: steps.length,
    earliest: steps[steps.length - 1],
    earliestDated,
    spellings: [...spellings],
    end: endAt(graph, row),
  }
}

function endAt(graph: TreeGraph, last: number): SurnameThreadEnd {
  const father = graph.fatherOf[last]
  if (father === NO_PERSON) {
    return { reason: isFatherCut(graph, last) ? 'cycle_cut' : 'no_father' }
  }
  const fatherId = graph.persons[father].id
  const surname = surnameOf(graph, father)
  return surname === null
    ? { reason: 'father_without_surname', fatherId }
    : { reason: 'other_surname', fatherId, surname }
}

/** For somebody without a father: a link was cut whose parent would have his place. */
function isFatherCut(graph: TreeGraph, child: number): boolean {
  const { persons, motherOf, indexById, cycleWarnings } = graph
  return cycleWarnings.some(({ cutLink }) => {
    if (cutLink.childId !== persons[child].id) return false
    const parent = indexById.get(cutLink.parentId)
    const gender = parent === undefined ? 'unknown' : persons[parent].gender
    if (gender === 'male') return true
    if (gender === 'unknown') return cutLink.role !== 'mother'
    // A woman recorded as the father is one only beside another mother.
    return cutLink.role === 'father' && motherOf[child] !== NO_PERSON
  })
}
