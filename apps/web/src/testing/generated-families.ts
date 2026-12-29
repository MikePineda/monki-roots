import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'

/** Somebody of a generated family: who they are, whatever the tree records of it. */
interface Relative {
  id: string
  isMale: boolean
  given: string
  /** Of the father, and then of the mother, as they are written. */
  surnames: [string, string]
}

/** A family of three generations whose visitor types a name, and what the tree has of it. */
export interface GeneratedFamily {
  tree: TreeData
  typed: string
  /** The first surname that each person of the tree really has, however it is recorded. */
  firstSurnames: ReadonlyMap<string, string>
}

/** A visitor the tree does not have, and their two parents, whom it has as a couple. */
export interface FamilyOfAbsentChild extends GeneratedFamily {
  parents: [father: string, mother: string]
  /** Both surnames were typed, and the tree has one of each parent. */
  isWhole: boolean
}

/** A visitor the tree has, with everybody who cannot be their parent. */
export interface FamilyOfRecordedVisitor extends GeneratedFamily {
  /** Partner, children and grandchildren. */
  made: string[]
}

/** Invented, in every shape that surnames have here: with "de" before, inside and nowhere. */
const SURNAMES = [
  ...['Wexby', 'Thorn', 'Krell', 'Ombravel', 'Tolvane', 'de Quill', 'del Rivenlow'],
  ...['de la Vorn', 'Montel de Ocra', 'Skrin de la Torv'],
]
const WOMEN = ['Zelpha', 'Carla', 'Nerea', 'Fenna Lucía', 'Marva de Lirn', 'Petra de los Vells']
const MEN = ['Brundel', 'Anselm', 'Tavrik', 'Yortu Feldrin', 'Quimbo de Lirn', 'Dorvan']

type Persons = Parameters<typeof smallTree>[0]
type Recorded = Persons[string]

/** The same numbers for the same seed, on every machine (mulberry32). */
function randomOf(seed: number) {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
  return {
    chance: (odds: number) => next() < odds,
    one: <T>(of: readonly T[]): T => of[Math.floor(next() * of.length)],
  }
}

/** A family being made: persons as they are, and as the tree has them. */
function newFamily(seed: number) {
  const { chance, one } = randomOf(seed)
  const persons: Persons = {
    root: { living: true, givenName: 'Ysolde', surname: 'Glimworth' },
  }
  const firstSurnames = new Map<string, string>()
  const couples: { person1Id: string; person2Id: string; marriage: null }[] = []
  const somebody = (id: string, isMale: boolean, first?: string, second?: string): Relative => ({
    ...{ id, isMale, given: one(isMale ? MEN : WOMEN) },
    surnames: [first ?? one(SURNAMES), second ?? one(SURNAMES)],
  })
  const childOf = (id: string, isMale: boolean, father: Relative, mother: Relative): Relative =>
    somebody(id, isMale, father.surnames[0], mother.surnames[0])
  /** With both surnames or with the first alone, as records are. */
  const record = (who: Relative, more: Partial<Recorded> = {}) => {
    firstSurnames.set(who.id, who.surnames[0])
    persons[who.id] = {
      ...{ living: true, gender: who.isMale ? 'male' : 'female', givenName: who.given },
      ...{ surname: chance(0.5) ? who.surnames.join(' ') : who.surnames[0], ...more },
    }
  }
  const couple = (one: Relative, other: Relative) =>
    couples.push({ person1Id: one.id, person2Id: other.id, marriage: null })
  const familyOf = (typed: string) => ({
    ...{ tree: smallTree(persons, { couples }), typed, firstSurnames },
  })
  return { chance, one, somebody, childOf, record, couple, familyOf }
}

/**
 * A child whom the tree lacks types their name, often that of a parent or a grandparent.
 * Both parents are recorded, with some of their own parents, brothers and other children.
 */
export function familyOfAbsentChild(seed: number): FamilyOfAbsentChild {
  const { chance, one, somebody, childOf, record, couple, familyOf } = newFamily(seed)
  const grandpa = somebody('grandpa', true)
  const grandma = somebody('grandma', false)
  const mumsDad = somebody('mumsDad', true, chance(0.15) ? grandpa.surnames[0] : undefined)
  const mumsMum = somebody('mumsMum', false)
  const father = childOf('father', true, grandpa, grandma)
  const mother = childOf('mother', false, mumsDad, mumsMum)
  if (chance(0.3)) father.given = grandpa.given
  if (chance(0.3)) mother.given = mumsMum.given
  const [hasHis, hasHers] = [chance(0.6), chance(0.6)]
  if (hasHis) for (const each of [grandpa, grandma]) record(each, { living: chance(0.5) })
  if (hasHers) for (const each of [mumsDad, mumsMum]) record(each, { living: chance(0.5) })
  if (hasHis) couple(grandpa, grandma)
  if (hasHers) couple(mumsDad, mumsMum)
  const his = hasHis ? { father: 'grandpa', mother: 'grandma' } : {}
  const hers = hasHers ? { father: 'mumsDad', mother: 'mumsMum' } : {}
  record(father, his)
  // Now and then nobody wrote down what she was called before she married.
  const isUnnamed = chance(0.1)
  record(mother, { ...hers, ...(isUnnamed && { surname: undefined }) })
  couple(father, mother)
  if (chance(0.4)) record(childOf('uncle', true, grandpa, grandma), his)
  for (const id of ['sibling', 'other']) {
    const siblings = { father: 'father', mother: 'mother' }
    if (chance(0.5)) record(childOf(id, chance(0.5), father, mother), siblings)
  }
  const self = childOf('self', chance(0.5), father, mother)
  if (chance(0.6)) self.given = one(self.isMale ? [father, grandpa] : [mother, grandma]).given
  const hasBoth = chance(0.75)
  const typed = [self.given, ...(hasBoth ? self.surnames : self.surnames.slice(0, 1))]
  return {
    ...familyOf(typed.join(' ')),
    ...{ parents: ['father', 'mother'], isWhole: hasBoth && !isUnnamed },
  }
}

/**
 * Somebody whom the tree has, beside a partner and with children and grandchildren, types
 * their name: with one surname or two, and a woman often her married one. Of some women
 * who do the tree has a name that does not confirm it: another given name before hers, or
 * no surname.
 */
export function familyOfRecordedVisitor(seed: number): FamilyOfRecordedVisitor {
  const { chance, one, somebody, childOf, record, couple, familyOf } = newFamily(seed)
  const self = somebody('self', chance(0.3))
  const partner = somebody('partner', !self.isMale, chance(0.1) ? self.surnames[0] : undefined)
  const parents = [
    somebody('father', true, self.surnames[0]),
    somebody('mother', false, self.surnames[1]),
  ]
  const isMarriedName = !self.isMale && chance(0.7)
  const isUnconfirmed = isMarriedName && chance(0.3)
  const hasParents = chance(0.5)
  record(self, {
    ...(hasParents && { father: 'father', mother: 'mother' }),
    ...(isUnconfirmed &&
      (chance(0.5) ? { givenName: `Ilsa ${self.given}` } : { surname: undefined })),
  })
  record(partner)
  couple(self, partner)
  if (hasParents) for (const each of parents) record(each)
  const [he, she] = self.isMale ? [self, partner] : [partner, self]
  const made = ['partner']
  for (const id of ['child', 'second']) {
    if (id === 'second' && chance(0.5)) continue
    const child = childOf(id, chance(0.6), he, she)
    record(child, { father: he.id, mother: she.id })
    made.push(id)
    if (chance(0.5)) continue
    const other = somebody(`${id}Partner`, !child.isMale)
    if (chance(0.5)) record(other)
    const [dad, mum] = child.isMale ? [child, other] : [other, child]
    const grandchild = childOf(`${id}Child`, chance(0.6), dad, mum)
    record(grandchild, { [child.isMale ? 'father' : 'mother']: id })
    made.push(grandchild.id)
  }
  const own = [self.given, ...(chance(0.5) ? self.surnames : self.surnames.slice(0, 1))]
  if (isMarriedName) {
    const his = chance(0.7) ? partner.surnames[0] : partner.surnames.join(' ')
    // A surname that begins with "de" is not given a second one.
    own.push(one(['', '', 'viuda ']) + (/^del? /.test(his) ? his : `de ${his}`))
  }
  return { ...familyOf(own.join(' ')), made }
}
