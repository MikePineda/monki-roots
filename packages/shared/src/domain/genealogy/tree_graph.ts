import { cutCycles } from './cycle_detection.ts'
import type { CycleWarning } from './cycle_detection.ts'
import type { PlacePrecision } from '../places/place_precision.ts'

export type Gender = 'male' | 'female' | 'unknown'

/** Something that happened to a person or a couple. Years are signed: 1 BCE is -1, there is no year 0. */
export interface LifeEvent {
  year: number | null
  /** GEDCOM X formal date, as imported. */
  formal: string | null
  /** The date as somebody wrote it. */
  original: string | null
  placeId: string | null
  /**
   * What the owner of the tree says of its place, over what the file made of it: the
   * country of today it was in, as ISO 3166-1 alpha-2 in capitals, or `null` for a place
   * that cannot be believed. Absent when they said nothing. Only `eventPlace` reads it.
   */
  correctedCountry?: string | null
}

export interface Person {
  id: string
  givenName: string
  surname: string
  displayName: string
  gender: Gender
  living: boolean
  birth: LifeEvent | null
  death: LifeEvent | null
  /** Number of attached sources; `null` when the export did not say. */
  sourceCount: number | null
  /**
   * What an import tells besides: titles of nobility, occupations, and full names
   * other than `displayName`. An absent list reads as an empty one; whoever
   * builds a person without them need not say so. Never those of the living,
   * unless the policy is `full`.
   */
  titles?: readonly string[]
  occupations?: readonly string[]
  otherNames?: readonly string[]
}

export type ParentRole = 'father' | 'mother' | 'unknown'
export type ParentLineage = 'biological' | 'adoptive' | 'step' | 'unknown'

export interface ParentLink {
  childId: string
  parentId: string
  /** As recorded. It can contradict the gender of the parent: `fatherOf` and `motherOf` decide. */
  role: ParentRole
  lineage: ParentLineage
  /** Ancestry follows preferred links only; the others are alternates. */
  preferred: boolean
}

export interface Couple {
  person1Id: string
  person2Id: string
  marriage: LifeEvent | null
}

export interface Place {
  id: string
  /** As the family typed it, or as the file lists it. */
  name: string
  /** The standardised text the file has next to a typed one. It decides the country. */
  standardName: string | null
  lat: number | null
  lng: number | null
  /** ISO 3166-1 alpha-2 of the country it lies in today. */
  countryCode: string | null
  precision: PlacePrecision
  /** Whoever wrote it had doubts, or `countryCode` is the best answer and not the only one. */
  approximate: boolean
}

/** A whole tree as plain lists: what an import produces and a snapshot carries. */
export interface TreeData {
  name: string
  rootPersonId: string
  persons: Person[]
  parentLinks: ParentLink[]
  couples: Couple[]
  places: Place[]
}

/** Marks "nobody" in the index arrays of a `TreeGraph`. */
export const NO_PERSON = -1

/** Rows grouped by owner: the values of `i` are `values[offsets[i]]` up to `offsets[i + 1]`. */
export interface GroupedIndexes {
  readonly offsets: Int32Array
  readonly values: Int32Array
}

/**
 * The indexed tree every calculation runs on. Persons are addressed by their
 * position in `persons`. The preferred parent links in it never form a cycle.
 */
export interface TreeGraph {
  readonly tree: TreeData
  readonly persons: readonly Person[]
  /**
   * How many of `persons` the tree records, from the first on: all of them, as a tree is
   * built. Whoever comes after stands in the family for one viewer and is no record. They
   * link that viewer to the tree, and no rule lists, counts, names or dates them: see
   * `isRecorded`.
   */
  readonly recordedPersons: number
  readonly indexById: ReadonlyMap<string, number>
  readonly placesById: ReadonlyMap<string, Place>
  /**
   * Preferred father and mother of each person, or `NO_PERSON`. By the gender of the
   * parent, and by the recorded role where it is unknown or both have the same: read who is
   * the father here and never in `ParentLink.role`.
   */
  readonly fatherOf: Int32Array
  readonly motherOf: Int32Array
  /** Children through preferred links. */
  readonly childrenOf: GroupedIndexes
  /** Partners through couple records. */
  readonly partnersOf: GroupedIndexes
  /** Every person, children always before their parents. */
  readonly topologicalOrder: Int32Array
  /** Links that ancestry does not follow, by child id. */
  readonly alternateParentLinks: ReadonlyMap<string, readonly ParentLink[]>
  /** Links that name a person the tree does not have. */
  readonly danglingParentLinks: readonly ParentLink[]
  /** Preferred links left out because they closed a cycle. */
  readonly cycleWarnings: readonly CycleWarning[]
}

export class UnknownPersonError extends Error {
  readonly code = 'E_UNKNOWN_PERSON'
  constructor() {
    super('The tree has no person with that id')
    this.name = 'UnknownPersonError'
  }
}

export class DuplicatePersonError extends Error {
  readonly code = 'E_DUPLICATE_PERSON'
  constructor() {
    super('The tree has two persons with the same id')
    this.name = 'DuplicatePersonError'
  }
}

/** Position of a person in the graph. Throws `UnknownPersonError`. */
/**
 * Somebody the tree has a record of. Who is not one is a place in the family and nothing
 * else: a walk goes through them and never tells of them.
 */
export function isRecorded(graph: Pick<TreeGraph, 'recordedPersons'>, person: number): boolean {
  return person < graph.recordedPersons
}

export function personIndex(graph: TreeGraph, personId: string): number {
  const index = graph.indexById.get(personId)
  if (index === undefined) throw new UnknownPersonError()
  return index
}

export function buildTreeGraph(tree: TreeData): TreeGraph {
  const { persons } = tree
  const indexById = new Map<string, number>()
  for (const [index, person] of persons.entries()) {
    if (indexById.has(person.id)) throw new DuplicatePersonError()
    indexById.set(person.id, index)
  }

  const chosen = chooseFollowedLinks(tree, indexById)
  let parents = parentArrays(persons, chosen.followed, indexById)
  let topologicalOrder = childrenFirst(parents.fatherOf, parents.motherOf)
  let cycleWarnings: CycleWarning[] = []
  // A short order means some persons wait forever for each other: a cycle.
  if (topologicalOrder.length < persons.length) {
    const { links, warnings } = cutCycles(
      chosen.followed.map(({ link }) => link),
      { rootId: tree.rootPersonId, persons }
    )
    const kept = new Set(links)
    cycleWarnings = warnings
    parents = parentArrays(
      persons,
      chosen.followed.filter(({ link }) => kept.has(link)),
      indexById
    )
    topologicalOrder = childrenFirst(parents.fatherOf, parents.motherOf)
  }

  return {
    tree,
    persons,
    indexById,
    placesById: new Map(tree.places.map((place) => [place.id, place])),
    ...parents,
    childrenOf: groupChildren(parents.fatherOf, parents.motherOf),
    partnersOf: groupPartners(tree.couples, indexById),
    recordedPersons: persons.length,
    topologicalOrder,
    alternateParentLinks: chosen.alternates,
    danglingParentLinks: chosen.dangling,
    cycleWarnings,
  }
}

type ParentSlot = 'father' | 'mother'

interface FollowedLink {
  link: ParentLink
  slot: ParentSlot
}

/**
 * At most two links per child, one of each recorded role; the first preferred link wins.
 * Genders say nothing here, but for a parent without a role: who is the father and who the
 * mother comes after, in `parentArrays`.
 */
function chooseFollowedLinks(tree: TreeData, indexById: ReadonlyMap<string, number>) {
  const slots = new Map<string, { father?: ParentLink; mother?: ParentLink }>()
  const followedSlot = new Map<ParentLink, ParentSlot>()
  const dangling: ParentLink[] = []
  const known: ParentLink[] = []

  const take = (link: ParentLink, wanted: readonly ParentSlot[]) => {
    const taken = slots.get(link.childId) ?? {}
    slots.set(link.childId, taken)
    // One person cannot fill both slots: that would double every path above.
    if (taken.father?.parentId === link.parentId || taken.mother?.parentId === link.parentId) return
    const slot = wanted.find((candidate) => taken[candidate] === undefined)
    if (slot === undefined) return
    taken[slot] = link
    followedSlot.set(link, slot)
  }

  for (const link of tree.parentLinks) {
    if (!indexById.has(link.childId) || !indexById.has(link.parentId)) dangling.push(link)
    else known.push(link)
  }
  for (const link of known) {
    if (link.preferred && link.role !== 'unknown') take(link, [link.role])
  }
  // Links without a role come last, so they never displace an explicit one.
  for (const link of known) {
    if (!link.preferred || link.role !== 'unknown') continue
    const { gender } = tree.persons[indexById.get(link.parentId)!]
    if (gender === 'male') take(link, ['father'])
    else if (gender === 'female') take(link, ['mother'])
    else take(link, ['father', 'mother'])
  }

  const followed: FollowedLink[] = []
  const alternates = new Map<string, ParentLink[]>()
  for (const link of known) {
    const slot = followedSlot.get(link)
    if (slot !== undefined) {
      followed.push({ link, slot })
      continue
    }
    const others = alternates.get(link.childId)
    if (others) others.push(link)
    else alternates.set(link.childId, [link])
  }
  return { followed, alternates, dangling }
}

function parentArrays(
  persons: readonly Person[],
  followed: readonly FollowedLink[],
  indexById: ReadonlyMap<string, number>
) {
  const fatherOf = new Int32Array(persons.length).fill(NO_PERSON)
  const motherOf = new Int32Array(persons.length).fill(NO_PERSON)
  /** Children of a parent without a role or a gender, who fits either place. */
  const undecided = new Map<number, ParentSlot>()
  for (const { link, slot } of followed) {
    const child = indexById.get(link.childId)!
    const parent = indexById.get(link.parentId)!
    const slotOf = slot === 'father' ? fatherOf : motherOf
    slotOf[child] = parent
    if (link.role === 'unknown' && persons[parent].gender === 'unknown') undecided.set(child, slot)
  }
  placeByGender({ fatherOf, motherOf }, persons, undecided)
  return { fatherOf, motherOf }
}

/**
 * Files list some couples the other way round: a woman as the father and a man as the
 * mother. A parent whose gender contradicts the recorded place takes the other one, unless
 * it belongs to whoever has it. So a couple of one gender stays as recorded, and nobody is
 * ever left out.
 */
function placeByGender(
  { fatherOf, motherOf }: Pick<TreeGraph, 'fatherOf' | 'motherOf'>,
  persons: readonly Person[],
  undecided: ReadonlyMap<number, ParentSlot>
): void {
  for (let child = 0; child < persons.length; child++) {
    const father = fatherOf[child]
    const mother = motherOf[child]
    const isFatherWrong = father !== NO_PERSON && persons[father].gender === 'female'
    const isMotherWrong = mother !== NO_PERSON && persons[mother].gender === 'male'
    if (!isFatherWrong && !isMotherWrong) continue
    const yields = undecided.get(child)
    const canMove =
      (isFatherWrong || father === NO_PERSON || yields === 'father') &&
      (isMotherWrong || mother === NO_PERSON || yields === 'mother')
    if (!canMove) continue
    fatherOf[child] = mother
    motherOf[child] = father
  }
}

/** Kahn's algorithm; persons on or above a cycle are missing from the result. */
function childrenFirst(fatherOf: Int32Array, motherOf: Int32Array): Int32Array {
  const count = fatherOf.length
  const waitingFor = new Int32Array(count)
  for (let child = 0; child < count; child++) {
    if (fatherOf[child] !== NO_PERSON) waitingFor[fatherOf[child]]++
    if (motherOf[child] !== NO_PERSON) waitingFor[motherOf[child]]++
  }
  const order = new Int32Array(count)
  let length = 0
  for (const [person, children] of waitingFor.entries()) {
    if (children === 0) order[length++] = person
  }
  let next = 0
  while (next < length) {
    const person = order[next++]
    for (const parent of [fatherOf[person], motherOf[person]]) {
      if (parent !== NO_PERSON && --waitingFor[parent] === 0) order[length++] = parent
    }
  }
  return order.subarray(0, length)
}

function groupChildren(fatherOf: Int32Array, motherOf: Int32Array): GroupedIndexes {
  const owners: number[] = []
  const values: number[] = []
  for (const [child, father] of fatherOf.entries()) {
    for (const parent of [father, motherOf[child]]) {
      if (parent === NO_PERSON) continue
      owners.push(parent)
      values.push(child)
    }
  }
  return groupByOwner(fatherOf.length, owners, values)
}

function groupPartners(
  couples: readonly Couple[],
  indexById: ReadonlyMap<string, number>
): GroupedIndexes {
  const owners: number[] = []
  const values: number[] = []
  for (const { person1Id, person2Id } of couples) {
    const first = indexById.get(person1Id)
    const second = indexById.get(person2Id)
    if (first === undefined || second === undefined || first === second) continue
    owners.push(first, second)
    values.push(second, first)
  }
  return groupByOwner(indexById.size, owners, values)
}

function groupByOwner(
  count: number,
  owners: readonly number[],
  values: readonly number[]
): GroupedIndexes {
  const offsets = new Int32Array(count + 1)
  for (const owner of owners) offsets[owner + 1]++
  for (let owner = 0; owner < count; owner++) offsets[owner + 1] += offsets[owner]
  const next = offsets.slice()
  const grouped = new Int32Array(values.length)
  for (const [row, owner] of owners.entries()) grouped[next[owner]++] = values[row]
  return { offsets, values: grouped }
}
