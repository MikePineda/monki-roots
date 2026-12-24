import {
  NO_ONE,
  type FamilyTree,
  type FamilyTreeBranches,
  type FamilyTreePerson,
  type FamilyTreePlace,
  type GrownParent,
} from './family_tree'
import type { PlaceNumber } from './tree_opening'

/** Branches that one step opens, the nearest to the middle of the view first. */
export const BRANCHES_PER_GROWTH = 24
/** Generations that it opens in each of them. */
export const GENERATIONS_PER_GROWTH = 2
/** Persons and references beyond the starting depth. One step may go over it, and no more. */
export const MOST_GROWN_PLACES = 4000
/** What is left once the far branches fold, so that they do not fold again at every step. */
const LEFT_AFTER_FOLDING = 0.75

type KeptParent = Omit<GrownParent, 'person'> & { person: FamilyTreePerson | null }

/**
 * What opened on top of a drawing while somebody moved over it: the parents of each place
 * that is open, and when each place was last near the view.
 */
export interface TreeGrowth {
  families: ReadonlyMap<PlaceNumber, readonly KeptParent[]>
  seen: ReadonlyMap<PlaceNumber, number>
  /** Counts the times that somebody stopped to look. */
  now: number
}

export const NO_GROWTH: TreeGrowth = { families: new Map(), seen: new Map(), now: 0 }

/** Somebody stopped, with these places in the view or near it. */
export function withSeen(growth: TreeGrowth, near: Iterable<PlaceNumber>): TreeGrowth {
  const [seen, now] = [new Map(growth.seen), growth.now + 1]
  for (const place of near) seen.set(place, now)
  return { ...growth, seen, now }
}

export function withBranches(
  growth: TreeGrowth,
  { families, persons }: FamilyTreeBranches
): TreeGrowth {
  const [grown, seen] = [new Map(growth.families), new Map(growth.seen)]
  for (const { child, parents } of families) {
    grown.set(
      child,
      parents.map((parent) => ({ ...parent, person: persons[parent.person] ?? null }))
    )
    // Just opened is as good as just seen.
    for (const { number } of parents) seen.set(number, growth.now)
  }
  return { ...growth, families: grown, seen }
}

/** The drawing with everything that opened on top of it, in the same order as without it. */
export function grownTree(tree: FamilyTree, { families }: TreeGrowth): FamilyTree {
  if (families.size === 0) return tree
  const parentsOf: number[][] = []
  for (const [at, { child }] of tree.slots.entries()) {
    if (child !== NO_ONE) (parentsOf[child] ??= []).push(at)
  }
  const persons = [...tree.persons]
  const places = new Map(persons.map(({ id }, at) => [id, at]))
  const placeOf = (person: FamilyTreePerson | null) => {
    if (person === null) return NO_ONE
    const known = places.get(person.id)
    if (known !== undefined) return known
    places.set(person.id, persons.length)
    return persons.push(person) - 1
  }

  const slots: FamilyTreePlace[] = [tree.slots[0]]
  /** Where each one is in the drawing below; `NO_ONE` for what grew. */
  const from = [0]
  for (let at = 0; at < slots.length; at++) {
    const { kind, number, person, generation } = slots[at]
    if (kind !== 'person') continue
    const own = from[at] === NO_ONE ? undefined : parentsOf[from[at]]
    const grown = families.get(number)
    if (own !== undefined && (grown === undefined || tree.slots[own[0]].kind !== 'more')) {
      for (const one of own) {
        slots.push({ ...tree.slots[one], child: at })
        from.push(one)
      }
      continue
    }
    const next = { generation: generation + 1, child: at }
    if (grown === undefined) {
      const isEnd = persons[person].above === 0
      const kind = isEnd ? 'end' : 'more'
      slots.push({ ...next, kind, number, side: null, person: NO_ONE, home: null })
      from.push(NO_ONE)
      continue
    }
    for (const [step, parent] of grown.entries()) {
      const side = step === 0 ? 'father' : 'mother'
      slots.push({ ...parent, ...next, side, person: placeOf(parent.person) })
      from.push(NO_ONE)
    }
  }
  return { ...tree, slots, persons }
}

/** Persons and references that opened on top of the first drawing. */
export function grownPlaces({ slots }: FamilyTree, { families }: TreeGrowth): number {
  return slots.filter((place) => isSomebody(place) && isGrown(slots, place, families)).length
}

/**
 * Over the ceiling, the branches that nobody is near go back to the note that says how much
 * there is above them: whole branches, the one unseen for the longest first, and of those
 * alike the one that is farthest up. Nothing near the view folds, nor the way down from it to
 * the focus, nor what the first drawing had.
 */
export function foldedGrowth(
  growth: TreeGrowth,
  { slots }: FamilyTree,
  most = MOST_GROWN_PLACES
): TreeGrowth {
  const { families, seen, now } = growth
  /** Of each place with everything above it. */
  const last = slots.map(({ number, kind }) => (isSomebody({ kind }) ? (seen.get(number) ?? 0) : 0))
  const size = slots.map((place) => +(isSomebody(place) && isGrown(slots, place, families)))
  let all = size.reduce((sum, one) => sum + one, 0)
  if (all <= most) return growth
  for (let at = slots.length - 1; at > 0; at--) {
    const { child } = slots[at]
    last[child] = Math.max(last[child], last[at])
    size[child] += size[at]
  }
  const isFar = ({ kind, number }: FamilyTreePlace, at: number) =>
    kind === 'person' && last[at] < now && families.has(number) && size[at] > 0
  const branches = [...slots.entries()].filter(
    ([at, place]) => isFar(place, at) && !isFar(slots[place.child] ?? slots[0], place.child)
  )
  branches.sort(([a], [b]) => last[a] - last[b] || slots[b].generation - slots[a].generation)

  const folded = new Set<number>()
  for (const [at, place] of branches) {
    if (all <= most * LEFT_AFTER_FOLDING) break
    folded.add(at)
    // It stays itself, without anybody above.
    all -= size[at] - +isGrown(slots, place, families)
  }
  if (folded.size === 0) return growth
  const left = new Map(families)
  for (const [at, { child, number }] of slots.entries()) {
    if (folded.has(child)) folded.add(at)
    if (folded.has(at)) left.delete(number)
  }
  return { ...growth, families: left }
}

const isSomebody = ({ kind }: Pick<FamilyTreePlace, 'kind'>) =>
  kind === 'person' || kind === 'reference'

const isGrown = (
  slots: readonly FamilyTreePlace[],
  { child }: FamilyTreePlace,
  families: TreeGrowth['families']
) => child !== NO_ONE && families.has(slots[child].number)

/** Without what the drawing below has opened meanwhile, along a line that somebody follows. */
export function growthOver(growth: TreeGrowth, { slots }: FamilyTree): TreeGrowth {
  const families = new Map(growth.families)
  for (const { kind, child } of slots) {
    if (kind !== 'more' && child !== NO_ONE) families.delete(slots[child].number)
  }
  return families.size === growth.families.size ? growth : { ...growth, families }
}
