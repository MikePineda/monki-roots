import { dateLimit } from './date_limit.ts'
import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { LifeEvent, Person, TreeGraph } from './tree_graph.ts'

/** Without a birth or a death year, nobody is assumed to have lived longer than this. */
export const LONGEST_ASSUMED_LIFE = 120

/**
 * A birth and a death farther apart contradict each other, in years. A tree has far more
 * wrong dates than persons who lived longer. Shorter than `LONGEST_ASSUMED_LIFE`, which
 * is for a missing year and has to keep everybody who may be right.
 */
export const LONGEST_PLAUSIBLE_LIFE = 110

/** Years from one signed year to another. From -1 to 1 is one year: there is no year 0. */
export function yearsBetween(from: number, to: number): number {
  return yearsOnOneScale(to) - yearsOnOneScale(from)
}

/** The signed year that lies `years` before another. */
export function yearsBefore(year: number, years: number): number {
  const scaleYear = yearsOnOneScale(year) - years
  return scaleYear > 0 ? scaleYear : scaleYear - 1
}

/** The signed year that comes `years` after another. */
export function yearsAfter(year: number, years: number): number {
  return yearsBefore(year, -years)
}

/**
 * `null` when the dates cannot tell: a missing year, one that is only a limit ("before
 * 1700"), a death before the birth, or more than `LONGEST_PLAUSIBLE_LIFE` years.
 */
export function ageAtDeath(person: Person): number | null {
  return ageAt(person, person.death)
}

/** Age of a parent when the child was born; `null` when the dates cannot tell, as above. */
export function parentAgeAtBirth(parent: Person, child: Person): number | null {
  return ageAt(parent, child.birth)
}

/** Ages of the preferred father and mother when the person was born. */
export function parentAgesAtBirth(
  graph: TreeGraph,
  childId: string
): { father: number | null; mother: number | null } {
  const child = personIndex(graph, childId)
  const ageOf = (parent: number) =>
    parent === NO_PERSON ? null : parentAgeAtBirth(graph.persons[parent], graph.persons[child])
  return { father: ageOf(graph.fatherOf[child]), mother: ageOf(graph.motherOf[child]) }
}

/** Whether the person was alive at some point of that year; `null` when the years cannot tell. */
export function isAliveInYear(person: Person, year: number): boolean | null {
  const birth = person.birth?.year ?? null
  const death = person.living ? null : (person.death?.year ?? null)
  if (year === 0) return false
  if (birth !== null && year < birth) return false
  if (death !== null && year > death) return false
  if (birth !== null && (death !== null || person.living)) return true
  if (year === birth || year === death) return true
  if (birth !== null && yearsBetween(birth, year) > LONGEST_ASSUMED_LIFE) return false
  if (death !== null && yearsBetween(year, death) > LONGEST_ASSUMED_LIFE) return false
  return null
}

function ageAt({ birth }: Person, event: LifeEvent | null): number | null {
  if (birth === null || event === null || birth.year === null || event.year === null) return null
  const age = yearsBetween(birth.year, event.year)
  if (age < 0 || age > LONGEST_PLAUSIBLE_LIFE) return null
  return dateLimit(birth) === null && dateLimit(event) === null ? age : null
}

function yearsOnOneScale(year: number): number {
  return year < 0 ? year + 1 : year
}
