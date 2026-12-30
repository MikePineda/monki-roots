import { dateLimit } from './date_limit.ts'
import type { DateLimit } from './date_limit.ts'
import { LONGEST_PLAUSIBLE_LIFE, yearsAfter, yearsBefore, yearsBetween } from './lifespan.ts'
import { NO_PERSON } from './tree_graph.ts'
import type { LifeEvent, Person, TreeGraph } from './tree_graph.ts'

/** Years assumed between a parent and their earliest child when the parent has no date. */
export const DEFAULT_GENERATION_YEARS = 30

/** Years between a known birth and an unknown death, or the other way round. */
export const ASSUMED_LIFE_YEARS = 60

/**
 * Nobody has a recorded date from before writing, not even in a legend: a year before this
 * one is what somebody typed for "unknown", such as 9999 BC.
 */
export const EARLIEST_CREDIBLE_YEAR = -5000

/** The years that may place a person in time. Not what a page shows as written. */
export interface CredibleYears {
  /** `null` when nothing tells, and never worked out for the living. */
  readonly birth: number | null
  readonly birthIsEstimate: boolean
  /** `null` when nothing tells, and for the living. */
  readonly death: number | null
  readonly deathIsEstimate: boolean
  /** The one year of the person: birth, else death, else an estimate, also about the living. */
  readonly year: number | null
  readonly yearIsEstimate: boolean
  /**
   * Whether the recorded year may be told as the year of the event. False without one, when
   * it cannot be true, and for a mere limit that does not place the person.
   */
  readonly birthHolds: boolean
  readonly deathHolds: boolean
}

/** The same as columns, by graph position: a large tree has too many persons for objects. */
interface YearColumns {
  /** `NaN` for `null`, here and in the next two. */
  readonly births: Float64Array
  readonly deaths: Float64Array
  readonly years: Float64Array
  /** The rest, as the sum of the five values below. */
  readonly flags: Uint8Array
}

export const BIRTH_HOLDS = 1
export const DEATH_HOLDS = 2
const BIRTH_IS_ESTIMATE = 4
const DEATH_IS_ESTIMATE = 8
const YEAR_IS_ESTIMATE = 16

const known = new WeakMap<TreeGraph, readonly CredibleYears[]>()
const knownColumns = new WeakMap<TreeGraph, YearColumns>()

/**
 * The credible years of everybody, by graph position. A recorded year counts as it is, but:
 *
 * - One before `EARLIEST_CREDIBLE_YEAR` is no date.
 * - One that is only a limit ("before 1700", and "after 1700" the same way) places nobody
 *   when the descendants give an estimate: it only keeps the estimate on its side. With
 *   nothing else it does place them, as an estimate.
 * - A birth and a death more than `LONGEST_PLAUSIBLE_LIFE` apart contradict each other. The
 *   one that fits the children stays, else the one that fits the parents, else the death. A
 *   mere limit never wins over a date.
 * - Whoever has a birth that is not used is dated by the one worked out, not by their death.
 * - Without a birth, a death that long after somebody was born to them is not used.
 *
 * What is missing is worked out: `ASSUMED_LIFE_YEARS` from the other year, and without any
 * from the earliest child, one generation before. A year of somebody living never decides
 * any of this. It only dates parents without a date of their own.
 *
 * Children go before their parents, so what a wrong date would say is never passed on.
 */
export function credibleYears(
  graph: TreeGraph,
  generationYears: number = DEFAULT_GENERATION_YEARS
): readonly CredibleYears[] {
  // Every view asks for these, and a graph never changes.
  if (generationYears !== DEFAULT_GENERATION_YEARS) {
    return inFull(readYears(graph, generationYears))
  }
  let years = known.get(graph)
  if (years === undefined) known.set(graph, (years = inFull(columnsOf(graph))))
  return years
}

/**
 * Only `birthHolds` and `deathHolds` of everybody, by graph position, as the bits
 * `BIRTH_HOLDS` and `DEATH_HOLDS` next to others. For whoever needs no more: `credibleYears`
 * makes an object for each person, which costs as much as working it all out.
 */
export function credibleYearFlags(graph: TreeGraph): Uint8Array {
  return columnsOf(graph).flags
}

/**
 * The bits `BIRTH_HOLDS` and `DEATH_HOLDS` of one person, and no other. The own dates of
 * nearly everybody settle them, so a page about a few persons does not work out the whole tree.
 */
export function yearsThatHold(graph: TreeGraph, row: number): number {
  const person = graph.persons[row]
  const columns = knownColumns.get(graph)
  const flags = columns === undefined ? flagsByOwnDates(person) : columns.flags[row]
  return (flags ?? columnsOf(graph).flags[row]) & (BIRTH_HOLDS | DEATH_HOLDS)
}

/** `null` for whoever has to be looked at together with the family. */
function flagsByOwnDates(person: Person): number | null {
  if (!person.living) return isWithoutDoubt(person) ? flagsWithoutDoubt(person) : null
  const { birth, death } = person
  return (recordedDate(birth) ? BIRTH_HOLDS : 0) | (recordedDate(death) ? DEATH_HOLDS : 0)
}

function columnsOf(graph: TreeGraph): YearColumns {
  let columns = knownColumns.get(graph)
  if (columns === undefined) {
    knownColumns.set(graph, (columns = readYears(graph, DEFAULT_GENERATION_YEARS)))
  }
  return columns
}

function inFull({ births, deaths, years, flags }: YearColumns): CredibleYears[] {
  return Array.from(flags, (flag, row) => ({
    birth: numberOrNull(births[row]),
    birthIsEstimate: (flag & BIRTH_IS_ESTIMATE) !== 0,
    death: numberOrNull(deaths[row]),
    deathIsEstimate: (flag & DEATH_IS_ESTIMATE) !== 0,
    year: numberOrNull(years[row]),
    yearIsEstimate: (flag & YEAR_IS_ESTIMATE) !== 0,
    birthHolds: (flag & BIRTH_HOLDS) !== 0,
    deathHolds: (flag & DEATH_HOLDS) !== 0,
  }))
}

function numberOrNull(year: number): number | null {
  return Number.isNaN(year) ? null : year
}

/** What the descendants say of somebody. `NO_YEAR` when they say nothing. */
interface FamilyYears {
  /** The earliest estimate that the children give. */
  estimate: number
  /** The same without any year of the living. */
  estimateByTheDead: number
  /** Nobody below was born later, so neither were they. Not an estimate, and by the dead alone. */
  bornBy: number
}

/** Later than any year, so that the smallest of several needs no exception. */
const NO_YEAR = Number.POSITIVE_INFINITY

function readYears(graph: TreeGraph, generationYears: number): YearColumns {
  const { persons, topologicalOrder, fatherOf, motherOf } = graph
  const estimates = new Float64Array(persons.length).fill(NO_YEAR)
  const estimatesByTheDead = estimates.slice()
  const bornBy = estimates.slice()
  const births = new Float64Array(persons.length).fill(Number.NaN)
  const deaths = births.slice()
  const years = births.slice()
  const flags = new Uint8Array(persons.length)
  // Nearly everybody: nothing of the family changes them, so the persons are read one after
  // the other. In the order of the family, reaching each one is the slow part.
  for (const [row, person] of persons.entries()) {
    if (!isWithoutDoubt(person)) continue
    const from = person.birth.year
    const to = person.death?.year ?? null
    births[row] = years[row] = from
    deaths[row] = to ?? yearsAfter(from, ASSUMED_LIFE_YEARS)
    flags[row] = flagsWithoutDoubt(person)
  }
  const tell = (parent: number, estimate: number, byTheDead: number, born: number) => {
    if (parent === NO_PERSON) return
    if (estimate < estimates[parent]) estimates[parent] = estimate
    if (byTheDead < estimatesByTheDead[parent]) estimatesByTheDead[parent] = byTheDead
    if (born < bornBy[parent]) bornBy[parent] = born
  }
  for (const row of topologicalOrder) {
    const father = fatherOf[row]
    const mother = motherOf[row]
    // Only those without a doubt have any by now.
    if (flags[row] !== 0) {
      const estimate = yearsBefore(years[row], generationYears)
      tell(father, estimate, estimate, years[row])
      tell(mother, estimate, estimate, years[row])
      continue
    }
    const person = persons[row]
    const family: FamilyYears = {
      estimate: estimates[row],
      estimateByTheDead: estimatesByTheDead[row],
      bornBy: bornBy[row],
    }
    const { own, passedOn } = person.living
      ? yearsOfTheLiving(person, family)
      : yearsOfTheDead(person, family, () => birthByParents(graph, row, generationYears))
    births[row] = own.birth ?? Number.NaN
    deaths[row] = own.death ?? Number.NaN
    years[row] = own.year ?? Number.NaN
    flags[row] =
      (own.birthHolds ? BIRTH_HOLDS : 0) |
      (own.deathHolds ? DEATH_HOLDS : 0) |
      (own.birthIsEstimate ? BIRTH_IS_ESTIMATE : 0) |
      (own.deathIsEstimate ? DEATH_IS_ESTIMATE : 0) |
      (own.yearIsEstimate ? YEAR_IS_ESTIMATE : 0)
    const estimate = yearsBefore(passedOn.estimate, generationYears)
    const estimateByTheDead = yearsBefore(passedOn.estimateByTheDead, generationYears)
    tell(father, estimate, estimateByTheDead, passedOn.bornBy)
    tell(mother, estimate, estimateByTheDead, passedOn.bornBy)
  }
  return { births, deaths, years, flags }
}

/**
 * Whether somebody dead has a date of birth and a death that agrees with it, or none: nearly
 * everybody who has dates. For them `yearsOfTheDead` gives the same and looks at everything.
 */
function isWithoutDoubt(
  person: Person
): person is Person & { birth: LifeEvent & { year: number } } {
  const { living, birth, death } = person
  if (living || birth === null || birth.year === null) return false
  if (birth.year < EARLIEST_CREDIBLE_YEAR || dateLimit(birth) !== null) return false
  if (death === null || death.year === null) return true
  const isLifeOfAnybody = death.year >= birth.year && !isTooLong(birth.year, death.year)
  return isLifeOfAnybody && dateLimit(death) === null
}

/** Of whoever `isWithoutDoubt`. */
function flagsWithoutDoubt({ death }: Person): number {
  return BIRTH_HOLDS | ((death?.year ?? null) === null ? DEATH_IS_ESTIMATE : DEATH_HOLDS)
}

interface Placed {
  own: CredibleYears
  /** The year of the person as their parents take it, by who says so. */
  passedOn: FamilyYears
}

/** Only what somebody recorded, but for `year`, which their parents need. */
function yearsOfTheLiving({ birth, death }: Person, family: FamilyYears): Placed {
  const born = recordedDate(birth)?.year ?? null
  const died = recordedDate(death)?.year ?? null
  const recorded = born ?? died
  return {
    own: {
      ...{ birth: born, birthIsEstimate: false, death: null, deathIsEstimate: false },
      year: recorded ?? orNull(family.estimate),
      yearIsEstimate: recorded === null && family.estimate !== NO_YEAR,
      ...{ birthHolds: born !== null, deathHolds: died !== null },
    },
    passedOn: { ...family, estimate: recorded ?? family.estimate },
  }
}

function yearsOfTheDead(
  person: Person,
  family: FamilyYears,
  byParents: () => number | null
): Placed {
  let birth = recordedDate(person.birth)
  let death = recordedDate(person.death)
  // One that comes before the birth was never used, and is no matter of too long a life.
  let diedFirst = false
  if (birth !== null && death !== null && death.latest < birth.earliest) {
    if (isExact(death) && !isExact(birth)) birth = null
    else {
      diedFirst = isExact(death)
      death = null
    }
  }
  if (birth !== null && death !== null && isTooLong(birth.latest, death.earliest)) {
    if (isBirthKept(birth, death, () => orNull(family.estimateByTheDead) ?? byParents())) {
      death = null
    } else birth = null
  }
  if (!isExact(birth)) {
    if (death !== null && isTooLong(family.bornBy, death.earliest)) death = null
    // "After 1500", of somebody with a child in 1040.
    if (birth !== null && birth.earliest > family.bornBy) birth = null
  }

  // Whoever has a date of their own takes no year from the living: nobody showed it before.
  const wasDated = (person.birth?.year ?? person.death?.year ?? null) !== null
  const estimate = wasDated ? family.estimateByTheDead : family.estimate
  const from = firstYear(birth, death, estimate)
  if (from === null) return { own: NOTHING, passedOn: family }

  const to = isExact(death)
    ? death.year
    : within(yearsAfter(from.year, ASSUMED_LIFE_YEARS), death?.earliest, death?.latest)
  // Of whom nobody recorded a birth, the death says when they lived, as it always did. Not
  // of whom has one that is not used: they would be younger than their own life.
  const hadBirth = (person.birth?.year ?? null) !== null
  const isPlacedByDeath = birth === null && death !== null && !from.isByFamily
  const isByDeath = isPlacedByDeath && !hadBirth
  const year = isByDeath ? death!.year : from.year
  const bornBy = isExact(birth)
    ? birth.year
    : Math.min(family.bornBy, birth?.latest ?? NO_YEAR, death?.latest ?? NO_YEAR)
  return {
    own: {
      ...{ birth: from.year, birthIsEstimate: !isExact(birth) },
      ...{ death: to, deathIsEstimate: !isExact(death) },
      ...{ year, yearIsEstimate: !isExact(isByDeath ? death : birth) },
      birthHolds: isExact(birth) || (birth !== null && !isExact(death) && !from.isByFamily),
      deathHolds: diedFirst || isExact(death) || isPlacedByDeath,
    },
    // Undated, they pass on what a living descendant says too, so an undated grandparent can be
    // dated from somebody living, as ever: the redacted copy decides which years are there.
    passedOn: {
      estimate: year,
      estimateByTheDead: wasDated ? year : family.estimateByTheDead,
      bornBy,
    },
  }
}

const NOTHING: CredibleYears = {
  ...{ birth: null, birthIsEstimate: false, death: null, deathIsEstimate: false },
  ...{ year: null, yearIsEstimate: false, birthHolds: false, deathHolds: false },
}

/** The first year of a life, on the right side of whatever limits its dates give. */
function firstYear(
  birth: RecordedDate | null,
  death: RecordedDate | null,
  estimate: number
): { year: number; isByFamily: boolean } | null {
  if (isExact(birth)) return { year: birth.year, isByFamily: false }
  // A limit that not even the estimate of the family respects says more than the estimate.
  const lastYear = death?.latest ?? NO_YEAR
  const isByFamily = !isExact(death) && estimate !== NO_YEAR && estimate <= lastYear
  let year = isByFamily ? estimate : null
  if (year === null && !isExact(death) && birth !== null && birth.year <= lastYear) {
    year = birth.year
  }
  year ??= death && yearsBefore(death.year, ASSUMED_LIFE_YEARS)
  if (year === null) return null
  const earliest = Math.max(
    birth?.earliest ?? -NO_YEAR,
    yearsBefore(death?.earliest ?? -NO_YEAR, LONGEST_PLAUSIBLE_LIFE)
  )
  return { year: within(year, earliest, birth?.latest), isByFamily }
}

/** One generation after the later parent, from what each recorded without a contradiction. */
function birthByParents(graph: TreeGraph, row: number, generationYears: number): number | null {
  let latest = -NO_YEAR
  for (const parent of [graph.fatherOf[row], graph.motherOf[row]]) {
    if (parent === NO_PERSON || graph.persons[parent].living) continue
    const birth = recordedDate(graph.persons[parent].birth)
    const death = recordedDate(graph.persons[parent].death)
    if (isExact(birth) && isExact(death) && isTooLong(birth.year, death.year)) continue
    if (isExact(birth)) latest = Math.max(latest, birth.year)
    else if (isExact(death)) latest = Math.max(latest, yearsBefore(death.year, ASSUMED_LIFE_YEARS))
  }
  return latest === -NO_YEAR ? null : yearsAfter(latest, generationYears)
}

/** A recorded year and the years between which the event was; a limit leaves one side open. */
interface RecordedDate {
  year: number
  limit: DateLimit | null
  earliest: number
  latest: number
}

function recordedDate(event: LifeEvent | null): RecordedDate | null {
  if (event === null || event.year === null || event.year < EARLIEST_CREDIBLE_YEAR) return null
  const { year } = event
  const limit = dateLimit(event)
  return {
    ...{ year, limit },
    earliest: limit === 'before' ? -NO_YEAR : year,
    latest: limit === 'after' ? NO_YEAR : year,
  }
}

/** Whether there is a date, and it is not only a limit. */
function isExact(date: RecordedDate | null): date is RecordedDate & { limit: null } {
  return date?.limit === null
}

function isTooLong(from: number, to: number): boolean {
  return yearsBetween(from, to) > LONGEST_PLAUSIBLE_LIFE
}

/**
 * Which of two dates too far apart stays: the one that is not only a limit, else the nearer to
 * the birth that the family expects, else the death. Of two equally near, the birth: it is the
 * one that can come before the children.
 */
function isBirthKept(
  birth: RecordedDate,
  death: RecordedDate,
  expectedBirth: () => number | null
): boolean {
  if (isExact(birth) !== isExact(death)) return isExact(birth)
  const expected = expectedBirth()
  if (expected === null) return false
  const byDeath = yearsBefore(death.year, ASSUMED_LIFE_YEARS)
  return Math.abs(yearsBetween(birth.year, expected)) <= Math.abs(yearsBetween(byDeath, expected))
}

function within(year: number, earliest = -NO_YEAR, latest = NO_YEAR): number {
  return Math.min(Math.max(year, earliest), latest)
}

function orNull(year: number): number | null {
  return year === NO_YEAR ? null : year
}
