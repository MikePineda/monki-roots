import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SeededRandom } from '../../../testing/seeded_random.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import type { SyntheticTreeOptions } from '../../../testing/synthetic_tree.ts'
import { greatCircleDistance } from '../../places/great_circle_distance.ts'
import type { Coordinates } from '../../places/place_country.ts'
import { GRANDPARENT_BRANCH_NAMES } from '../ancestor_paths.ts'
import { centuryOf } from '../century.ts'
import type { DatePoint } from '../gedcomx_date.ts'
import { climbGenerations } from '../generation_layers.ts'
import { ageAtDeath } from '../lifespan.ts'
import { longestLines } from '../longest_lines.ts'
import { pedigreeCollapse } from '../pedigree_collapse.ts'
import { compareText, countOne, rankedCounts } from '../ranked_counts.ts'
import { buildTreeGraph, NO_PERSON, personIndex } from '../tree_graph.ts'
import type { LifeEvent, Person, TreeData, TreeGraph } from '../tree_graph.ts'
import { credibleEventYear } from '../recorded_credible_year.ts'
import { datedYear } from './dated_year.ts'
import { yearsOfAge } from './exact_date.ts'
import type { FactPerson } from './fact_person.ts'
import { feedFacts } from './feed_facts.ts'
import type { FeedFact } from './feed_facts.ts'
import { firstInOrder } from './first_in_order.ts'
import { hasSources } from './has_sources.ts'
import type { KnownGeneration } from './known_ancestors_by_generation.ts'
import type { LongestLivedAncestorFact } from './longest_lived_ancestor.ts'
import type { OldestAncestorFact } from './oldest_ancestor.ts'
import type { ParentAge } from './parent_ages.ts'

/*
 * `feedFacts` against its first version, which is below: every generator alone,
 * walking the ancestors again, folding every name and making a list of whatever
 * it chooses from. Slow and plain, so do not make it faster.
 */
const TREES = 90

const DETAILS = { titledRate: 0.3, occupationRate: 0.14, otherNameRate: 0.38 }
const SHAPES: SyntheticTreeOptions[] = [
  { personCount: 300, livingGenerations: 0 },
  { personCount: 600, depth: 8, collapseRate: 0.6, siblingRate: 0.4 },
  { personCount: 400, depth: 30, spineLength: 120, collapseRate: 0.3 },
  { personCount: 500, depth: 6, collapseRate: 0, cycles: 3 },
  { personCount: 700, placeCount: 200, realShape: true },
  { personCount: 60, depth: 40, collapseRate: 0.9, livingGenerations: 4 },
]

/** What families do and the synthetic tree does not: ties, other spellings, gaps and doubts. */
function disturb(tree: TreeData, random: SeededRandom): void {
  const spell = (text: string) =>
    random.pick([text, text.toUpperCase(), ` ${text}  `, text.replace('o', 'ó'), text, text, ''])
  for (const place of tree.places) {
    if (random.chance(0.2)) place.approximate = true
    if (random.chance(0.2)) place.countryCode = place.countryCode?.toLowerCase() ?? null
  }
  for (const person of tree.persons) {
    if (random.chance(0.3)) person.givenName = spell(person.givenName)
    if (random.chance(0.3)) person.surname = spell(person.surname)
    if (random.chance(0.1)) person.displayName = random.pick(['', ' ', ` ${person.displayName} `])
    if (random.chance(0.05)) person.living = true
    if (random.chance(0.1)) person.sourceCount = random.pick([null, 0])
    if (random.chance(0.1)) person.titles = ['Duke', spell('Duke'), 'Lord of Nowhere']
    if (random.chance(0.1)) person.occupations = undefined
    const { birth } = person
    if (birth === null || birth.formal === null || !random.chance(0.4)) continue
    birth.formal = random.pick([
      birth.formal.slice(0, 5),
      birth.formal.slice(0, 8),
      `${birth.formal.slice(0, 5)}-06-15`,
      `${birth.formal.slice(0, 5)}-06-15T10:00Z`,
      `${birth.formal}/`,
      ` ${birth.formal}`,
    ])
  }
}

/** Everybody's parents are the next two: a hundred persons with more paths than a number can count. */
function collapsedChain(count: number, random: SeededRandom): TreeData {
  const id = (n: number) => `n${n}`
  return smallTree(
    Object.fromEntries(
      Array.from({ length: count }, (_, n) => [
        id(n),
        {
          ...(n + 1 < count && { father: id(n + 1) }),
          ...(n + 2 < count && { mother: id(n + 2) }),
          ...{ givenName: random.pick(['Zorvan', 'zorvan', 'Quimbo']), born: 1900 - n * 15 },
          sources: random.between(0, 1),
        },
      ])
    )
  )
}

function assertUnchanged(tree: TreeData, random: SeededRandom, told: Set<string>, name: string) {
  const graph = buildTreeGraph(tree)
  const viewers = [
    tree.rootPersonId,
    ...Array.from({ length: 4 }, () => random.pick(tree.persons).id),
  ]
  // The first one again, after the others have left what they remember.
  for (const viewerId of [...viewers, tree.rootPersonId]) {
    const facts = feedFacts(graph, viewerId)
    for (const { kind } of facts) told.add(kind)
    assert.deepEqual(facts, slowFeedFacts(graph, viewerId), `${name}, viewer ${viewerId}`)
  }
}

test('test_feed_facts_are_unchanged_by_the_shared_context', () => {
  const told = new Set<string>()
  for (let seed = 1; seed <= TREES; seed++) {
    const random = new SeededRandom(seed)
    const tree = syntheticTree({ seed, ...DETAILS, ...SHAPES[seed % SHAPES.length] })
    if (seed % 4 !== 0) disturb(tree, random)
    assertUnchanged(tree, random, told, `seed ${seed}`)
  }
  assert.equal(told.size, GENERATORS.length)
})

test('test_the_facts_of_collapsed_chains_are_unchanged_by_the_shared_context', () => {
  const told = new Set<string>()
  for (let seed = 1; seed <= 20; seed++) {
    const random = new SeededRandom(seed)
    const tree = collapsedChain(seed * 10, random)
    if (seed % 2 === 0) disturb(tree, random)
    assertUnchanged(tree, random, told, `chain ${seed}`)
  }
  assert.ok(told.has('ancestors_reached_by_several_paths'))
})

const GENERATORS: readonly ((graph: TreeGraph, viewerId: string) => FeedFact | null)[] = [
  oldestAncestor,
  longestLivedAncestor,
  mostRepeatedGivenName,
  ancestorsReachedBySeveralPaths,
  deepestLineByGrandparent,
  youngestParent,
  oldestParent,
  largestFamily,
  givenNameHandedDown,
  bornOnTheViewersDay,
  bornAndDiedInDifferentCountries,
  centuryWithMostAncestors,
  parentAgeByCentury,
  knownAncestorsByGeneration,
  titledAncestors,
  mostCommonOccupation,
  countriesOfOrigin,
  farthestBirthplace,
  mostCommonSurname,
]

function slowFeedFacts(graph: TreeGraph, viewerId: string): FeedFact[] {
  return GENERATORS.map((generate) => generate(graph, viewerId)).filter((fact) => fact !== null)
}

function foldText(text: string): string {
  const bare = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return bare.toLowerCase().trim().replace(/\s+/g, ' ')
}

const DATE_POINT = /^([+-])(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T[\d:.+\-Z]+)?)?)?$/

/** For the dates of a synthetic tree, whose months and days exist. */
function exactDate(event: LifeEvent | null): DatePoint | null {
  const match = event?.formal ? DATE_POINT.exec(event.formal.trim()) : null
  if (match === null) return null
  const [, sign, year, month, day] = match
  return {
    year: Number(year) * (sign === '-' ? -1 : 1),
    month: month === undefined ? null : Number(month),
    day: day === undefined ? null : Number(day),
  }
}

/** By walking up from the viewer, one generation after the other, and sorting. */
function ancestorsInOrder({ fatherOf, motherOf, topologicalOrder }: TreeGraph, start: number) {
  const reached = new Set([start])
  for (const row of reached) {
    for (const parent of [fatherOf[row], motherOf[row]])
      if (parent !== NO_PERSON) reached.add(parent)
  }
  return topologicalOrder.filter((row) => reached.has(row))
}

function deceasedAncestors(graph: TreeGraph, viewerId: string): Int32Array {
  const viewer = personIndex(graph, viewerId)
  return ancestorsInOrder(graph, viewer).filter(
    (row) => row !== viewer && !graph.persons[row].living
  )
}

function factPerson({ id, displayName, living }: Person): FactPerson | null {
  const name = displayName.trim()
  return living || name === '' ? null : { id, name }
}

function certainCountry(graph: TreeGraph, event: LifeEvent | null): string | null {
  const place = event?.placeId ? graph.placesById.get(event.placeId) : undefined
  // Mexico is the only land of these trees that the records reached late.
  if (place?.countryCode?.toUpperCase() === 'MX' && (event?.year ?? 1492) < 1492) return null
  return !place?.countryCode || place.approximate ? null : place.countryCode.toUpperCase()
}

class FoldedTally {
  readonly #counts = new Map<string, number>()
  readonly #spellings = new Map<string, Map<string, number>>()

  /** One person's texts: the same one twice counts once. Empty ones do not count. */
  add(texts: readonly string[]): void {
    const folded = new Set<string>()
    for (const text of texts) {
      const key = foldText(text)
      if (key === '' || folded.has(key)) continue
      folded.add(key)
      countOne(this.#counts, key)
      const spellings = this.#spellings.get(key) ?? new Map<string, number>()
      this.#spellings.set(key, spellings)
      countOne(spellings, text.trim().replace(/\s+/g, ' '))
    }
  }

  /**
   * The text of at least two persons that most have, in its usual spelling.
   * Among equals the first in alphabetical order, both for texts and spellings.
   */
  mostShared(): { text: string; count: number } | null {
    const [winner] = rankedCounts(this.#counts)
    if (winner === undefined || winner[1] < 2) return null
    const [[text]] = rankedCounts(this.#spellings.get(winner[0])!)
    return { text, count: winner[1] }
  }
}

function parentAges(graph: TreeGraph, viewerId: string): ParentAge[] {
  const { persons, childrenOf } = graph
  const ages: ParentAge[] = []
  const birthOf = (row: number) => exactDate(persons[row].birth)
  for (const row of deceasedAncestors(graph, viewerId)) {
    const parent = factPerson(persons[row])
    const parentBirth = birthOf(row)
    if (parent === null || parentBirth === null) continue
    const isParentDocumented = hasSources(persons[row])
    for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
      const child = factPerson(persons[childrenOf.values[at]])
      const birth = birthOf(childrenOf.values[at])
      if (child === null || birth === null) continue
      const age = yearsOfAge(parentBirth, birth)
      if (age >= 14 && age <= 80) {
        const documented = isParentDocumented && hasSources(persons[childrenOf.values[at]])
        ages.push({ parent, child, age, year: birth.year, documented })
      }
    }
  }
  return ages
}

function compareDocumented(a: ParentAge, b: ParentAge): number {
  return Number(b.documented) - Number(a.documented)
}

function compareParentAndChild(a: ParentAge, b: ParentAge): number {
  return compareText(a.parent.id, b.parent.id) || compareText(a.child.id, b.child.id)
}

function oldestAncestor(graph: TreeGraph, viewerId: string): FeedFact | null {
  const viewer = personIndex(graph, viewerId)
  let oldest: OldestAncestorFact | null = null
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = row === viewer ? null : factPerson(graph.persons[row])
    const year = datedYear(graph, row)
    if (person === null || year === null) continue
    if (
      oldest === null ||
      year.year < oldest.year.year ||
      (year.year === oldest.year.year && person.id < oldest.person.id)
    ) {
      oldest = { kind: 'oldest_ancestor', person, year }
    }
  }
  return oldest
}

function longestLivedAncestor(graph: TreeGraph, viewerId: string): FeedFact | null {
  const viewer = personIndex(graph, viewerId)
  let longest: LongestLivedAncestorFact | null = null
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = row === viewer ? null : factPerson(graph.persons[row])
    const documented = hasSources(graph.persons[row])
    const age = ageAtDeath(graph.persons[row])
    if (person === null || age === null || age === 0 || age > 110) continue
    if (
      longest === null ||
      (documented !== longest.documented
        ? documented
        : age > longest.age || (age === longest.age && person.id < longest.person.id))
    ) {
      longest = { kind: 'longest_lived_ancestor', person, age, documented }
    }
  }
  return longest
}

function mostRepeatedGivenName(graph: TreeGraph, viewerId: string): FeedFact | null {
  const viewer = personIndex(graph, viewerId)
  const names = new Map<string, { givenName: string; count: number }>()
  for (const row of ancestorsInOrder(graph, viewer)) {
    const person = graph.persons[row]
    const givenName = person.givenName.trim().replace(/\s+/g, ' ')
    if (row === viewer || person.living || givenName === '') continue
    const key = givenName.toLowerCase()
    const known = names.get(key)
    if (known) known.count++
    else names.set(key, { givenName, count: 1 })
  }

  let winner: [string, { givenName: string; count: number }] | null = null
  for (const entry of names) {
    const [key, { count }] = entry
    if (count < 2) continue
    if (
      winner === null ||
      count > winner[1].count ||
      (count === winner[1].count && key < winner[0])
    ) {
      winner = entry
    }
  }
  return winner && { kind: 'most_repeated_given_name', ...winner[1] }
}

function ancestorsReachedBySeveralPaths(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { repeatedAncestors } = pedigreeCollapse(graph, viewerId)
  if (repeatedAncestors.length === 0) return null
  const [{ personId, pathCount }] = repeatedAncestors
  const person = factPerson(graph.persons[personIndex(graph, personId)])
  const count = repeatedAncestors.length
  return person && { kind: 'ancestors_reached_by_several_paths', count, person, pathCount }
}

function deepestLineByGrandparent(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { byGrandparent } = longestLines(graph, viewerId)
  const lines = GRANDPARENT_BRANCH_NAMES.flatMap((branch) =>
    byGrandparent[branch].slice(0, 1).map(({ generations, personIds }) => ({
      branch,
      generations,
      grandparentId: personIds[2],
    }))
  ).sort((a, b) => b.generations - a.generations)
  if (lines.length === 0 || lines[0].generations === lines[1]?.generations) return null
  const [{ branch, generations, grandparentId }] = lines
  const grandparent = graph.persons[personIndex(graph, grandparentId)]
  return {
    kind: 'deepest_line_by_grandparent',
    branch,
    grandparent: factPerson(grandparent),
    grandparentGender: grandparent.gender,
    generations,
  }
}

function youngestParent(graph: TreeGraph, viewerId: string): FeedFact | null {
  const youngest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => compareDocumented(a, b) || a.age - b.age || compareParentAndChild(a, b)
  )
  return youngest && { kind: 'youngest_parent', ...youngest }
}

function oldestParent(graph: TreeGraph, viewerId: string): FeedFact | null {
  const oldest = firstInOrder(
    parentAges(graph, viewerId),
    (a, b) => compareDocumented(a, b) || b.age - a.age || compareParentAndChild(a, b)
  )
  return oldest && { kind: 'oldest_parent', ...oldest }
}

interface Family {
  father: number
  mother: number
  children: number
}

function largestFamily(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { persons, fatherOf, motherOf } = graph
  const keyOf = (child: number) =>
    (fatherOf[child] + 1) * (persons.length + 1) + (motherOf[child] + 1)

  const families = new Map<number, Family>()
  for (const child of ancestorsInOrder(graph, personIndex(graph, viewerId))) {
    const father = fatherOf[child]
    const mother = motherOf[child]
    if (father === NO_PERSON && mother === NO_PERSON) continue
    if (persons[father]?.living || persons[mother]?.living) continue
    families.set(keyOf(child), { father, mother, children: 0 })
  }
  for (const [child, person] of persons.entries()) {
    if (person.living) continue
    const family = families.get(keyOf(child))
    if (family !== undefined) family.children++
  }

  const named = (row: number) => (row === NO_PERSON ? null : factPerson(persons[row]))
  const idOf = (row: number) => (row === NO_PERSON ? '' : persons[row].id)
  const largest = firstInOrder(
    [...families.values()].filter(
      ({ father, mother }) => named(father) !== null || named(mother) !== null
    ),
    (a, b) =>
      b.children - a.children ||
      compareText(idOf(a.father), idOf(b.father)) ||
      compareText(idOf(a.mother), idOf(b.mother))
  )
  if (largest === null || largest.children < 2) return null
  return {
    kind: 'largest_family',
    father: named(largest.father),
    mother: named(largest.mother),
    children: largest.children,
  }
}

function givenNameHandedDown(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { persons, fatherOf, motherOf } = graph
  const ancestors = [...deceasedAncestors(graph, viewerId)].filter(
    (row) => factPerson(persons[row]) !== null && persons[row].givenName.trim() !== ''
  )
  const names = new Map(ancestors.map((row) => [row, foldText(persons[row].givenName)]))
  /** Length of the longest run from each ancestor down, and who it ends with. */
  const runs = new Map(ancestors.map((row) => [row, { generations: 1, last: row }]))
  // Children first: the run of a person is final when their turn comes.
  for (const child of ancestors) {
    const { generations, last } = runs.get(child)!
    for (const parent of [fatherOf[child], motherOf[child]]) {
      if (parent === NO_PERSON || names.get(parent) !== names.get(child)) continue
      const known = runs.get(parent)!
      const isLonger = generations + 1 > known.generations
      const isTied = generations + 1 === known.generations
      if (isLonger || (isTied && persons[last].id < persons[known.last].id)) {
        runs.set(parent, { generations: generations + 1, last })
      }
    }
  }

  const longest = firstInOrder(
    runs,
    ([a, first], [b, second]) =>
      second.generations - first.generations || compareText(persons[a].id, persons[b].id)
  )
  if (longest === null || longest[1].generations < 3) return null
  const [row, { generations, last }] = longest
  return {
    kind: 'given_name_handed_down',
    givenName: persons[row].givenName.trim().replace(/\s+/g, ' '),
    generations,
    first: factPerson(persons[row])!,
    last: factPerson(persons[last])!,
  }
}

function bornOnTheViewersDay(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { persons } = graph
  const own = exactDate(persons[personIndex(graph, viewerId)].birth)
  if (own === null || own.month === null || own.day === null) return null
  const { month, day } = own
  const sharing: { person: FactPerson; year: number }[] = []
  for (const row of deceasedAncestors(graph, viewerId)) {
    const person = factPerson(persons[row])
    const birth = exactDate(persons[row].birth)
    if (person === null || birth?.month !== month || birth.day !== day) continue
    sharing.push({ person, year: birth.year })
  }
  const first = firstInOrder(
    sharing,
    (a, b) => a.year - b.year || compareText(a.person.id, b.person.id)
  )
  return first && { kind: 'born_on_the_viewers_day', month, day, count: sharing.length, ...first }
}

function bornAndDiedInDifferentCountries(graph: TreeGraph, viewerId: string): FeedFact | null {
  const pairs = new Map<string, number>()
  let count = 0
  for (const row of deceasedAncestors(graph, viewerId)) {
    const { birth, death } = graph.persons[row]
    const bornIn = certainCountry(graph, birth)
    const diedIn = certainCountry(graph, death)
    if (bornIn === null || diedIn === null || bornIn === diedIn) continue
    count++
    countOne(pairs, `${bornIn} ${diedIn}`)
  }
  if (count === 0) return null
  const [[pair, times]] = rankedCounts(pairs)
  const [bornIn, diedIn] = pair.split(' ')
  return {
    kind: 'born_and_died_in_different_countries',
    count,
    mostFrequent: { bornIn, diedIn, count: times },
  }
}

function centuryWithMostAncestors(graph: TreeGraph, viewerId: string): FeedFact | null {
  const centuries = new Map<number, number>()
  let datedAncestors = 0
  for (const row of deceasedAncestors(graph, viewerId)) {
    // An open date ("after 1850") is no year of birth: `slow_reference.test.ts` judges which.
    const year = credibleEventYear(graph, row, 'birth')
    if (year === null) continue
    datedAncestors++
    countOne(centuries, centuryOf(year))
  }
  const most = firstInOrder(centuries, ([a, first], [b, second]) => second - first || a - b)
  if (most === null || most[1] < 2) return null
  const [century, count] = most
  return { kind: 'century_with_most_ancestors', century, count, datedAncestors }
}

function parentAgeByCentury(graph: TreeGraph, viewerId: string): FeedFact | null {
  const totals = new Map<number, { years: number; births: number }>()
  for (const { age, year } of parentAges(graph, viewerId)) {
    const century = centuryOf(year)
    const total = totals.get(century) ?? { years: 0, births: 0 }
    totals.set(century, { years: total.years + age, births: total.births + 1 })
  }
  const centuries = [...totals]
    .filter(([, { births }]) => births >= 5)
    .sort(([a], [b]) => a - b)
    .map(([century, { years, births }]) => ({ century, averageAge: years / births, births }))
  return centuries.length === 0 ? null : { kind: 'parent_age_by_century', centuries }
}

function knownAncestorsByGeneration(graph: TreeGraph, viewerId: string): FeedFact | null {
  let lastComplete: KnownGeneration | null = null
  let firstSparse: KnownGeneration | null = null
  for (const { generation, filledPositions } of climbGenerations(
    graph,
    personIndex(graph, viewerId)
  )) {
    if (generation === 0) continue
    if (generation > 50) break
    const expected = 2 ** generation
    const layer = { generation, known: Number(filledPositions), expected }
    if (layer.known === expected) lastComplete = layer
    if (layer.known * 2 >= expected) continue
    // Nothing above a gap is complete again.
    firstSparse = layer
    break
  }
  if (lastComplete === null && firstSparse === null) return null
  return { kind: 'known_ancestors_by_generation', lastComplete, firstSparse }
}

function titledAncestors(graph: TreeGraph, viewerId: string): FeedFact | null {
  const tally = new FoldedTally()
  let count = 0
  for (const row of deceasedAncestors(graph, viewerId)) {
    const titles = graph.persons[row].titles ?? []
    if (titles.length === 0) continue
    count++
    tally.add(titles)
  }
  if (count === 0) return null
  const most = tally.mostShared()
  return {
    kind: 'titled_ancestors',
    count,
    mostFrequent: most && { title: most.text, count: most.count },
  }
}

function mostCommonOccupation(graph: TreeGraph, viewerId: string): FeedFact | null {
  const tally = new FoldedTally()
  for (const row of deceasedAncestors(graph, viewerId)) {
    tally.add(graph.persons[row].occupations ?? [])
  }
  const most = tally.mostShared()
  return most && { kind: 'most_common_occupation', occupation: most.text, count: most.count }
}

function countriesOfOrigin(graph: TreeGraph, viewerId: string): FeedFact | null {
  const counts = new Map<string, number>()
  for (const row of deceasedAncestors(graph, viewerId)) {
    const country = certainCountry(graph, graph.persons[row].birth)
    if (country !== null) countOne(counts, country)
  }
  if (counts.size === 0) return null
  return {
    kind: 'countries_of_origin',
    countries: counts.size,
    top: rankedCounts(counts)
      .slice(0, 3)
      .map(([countryCode, ancestors]) => ({ countryCode, ancestors })),
  }
}

function farthestBirthplace(graph: TreeGraph, viewerId: string): FeedFact | null {
  const { persons } = graph
  const own = birthCoordinates(graph, persons[personIndex(graph, viewerId)])
  if (own === null) return null
  const born: { person: FactPerson; kilometres: number }[] = []
  for (const row of deceasedAncestors(graph, viewerId)) {
    const person = factPerson(persons[row])
    const there = birthCoordinates(graph, persons[row])
    if (person === null || there === null) continue
    born.push({ person, kilometres: greatCircleDistance(own, there) })
  }
  const farthest = firstInOrder(
    born,
    (a, b) => b.kilometres - a.kilometres || compareText(a.person.id, b.person.id)
  )
  if (farthest === null || farthest.kilometres === 0) return null
  return { kind: 'farthest_birthplace', ...farthest }
}

function birthCoordinates(graph: TreeGraph, { birth }: Person): Coordinates | null {
  const place = birth?.placeId ? graph.placesById.get(birth.placeId) : undefined
  if (place === undefined || place.lat === null || place.lng === null) return null
  return { lat: place.lat, lng: place.lng }
}

function mostCommonSurname(graph: TreeGraph, viewerId: string): FeedFact | null {
  const tally = new FoldedTally()
  for (const row of deceasedAncestors(graph, viewerId)) tally.add([graph.persons[row].surname])
  const most = tally.mostShared()
  return most && { kind: 'most_common_surname', surname: most.text, count: most.count }
}
