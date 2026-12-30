import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SeededRandom } from '../../testing/seeded_random.ts'
import { smallEvent } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import {
  ancestorBranches,
  countAncestorPaths,
  exampleAncestorPaths,
  GRANDPARENT_BRANCH,
} from './ancestor_paths.ts'
import { completeness } from './completeness.ts'
import { cutCycles } from './cycle_detection.ts'
import { ancestorGenerations } from './generations.ts'
import { kinshipFrom } from './kinship.ts'
import type { Kinship } from './kinship.ts'
import { longestLines } from './longest_lines.ts'
import { pedigreeCollapse } from './pedigree_collapse.ts'
import { classifyReliability } from './reliability.ts'
import type { Reliability } from './reliability.ts'
import { decodeSnapshot, encodeSnapshot } from './snapshot_codec.ts'
import { buildTreeGraph } from './tree_graph.ts'
import type { LifeEvent, ParentLink, TreeData } from './tree_graph.ts'
import { treeStats } from './tree_stats.ts'

/*
 * Every algorithm against the obvious way to compute the same thing: walk each
 * path one by one. That only works on small trees, so there are many of them.
 */
const TREES = 400
const CUTOFF = 1500

/** Up to 14 persons with random parents, so lines cross and generations mix all the time. */
function randomTree(seed: number): TreeData {
  const random = new SeededRandom(seed)
  const count = random.between(1, 14)
  const ids = Array.from({ length: count }, (_, at) => `p${String(at).padStart(2, '0')}`)
  // Shuffled, so that ids say nothing about who is older.
  for (let at = count - 1; at > 0; at--) {
    const other = random.between(0, at)
    ;[ids[at], ids[other]] = [ids[other], ids[at]]
  }
  const described: Record<string, SmallTreePerson> = {}
  /** A year, a limit or what people type for "unknown". */
  const date = () => {
    const year = random.between(1300, 1700)
    return random.chance(0.6)
      ? year
      : smallEvent(random.pick([`/+${year}`, `+${year}/`, '-9998', `A+${year}`]))
  }
  for (const [at, id] of ids.entries()) {
    const older = (offset: number) =>
      ids.filter((_, index) => index > at && index <= at + 5 && index % 2 === offset)
    const [fathers, mothers] = [older(0), older(1)]
    described[id] = {
      father: fathers.length > 0 && random.chance(0.75) ? random.pick(fathers) : undefined,
      mother: mothers.length > 0 && random.chance(0.75) ? random.pick(mothers) : undefined,
      born: random.chance(0.6) ? date() : undefined,
      died: random.chance(0.4) ? date() : undefined,
      living: random.chance(0.1),
      sources: random.pick([null, 0, 3]),
    }
  }
  const couples = Array.from({ length: random.between(0, 3) }, () => ({
    person1Id: random.pick(ids),
    person2Id: random.pick(ids),
    marriage: null,
  }))
  // Files list some couples the other way round, or two parents of one gender.
  const genders = new SeededRandom(seed + 10_000)
  for (const id of ids) {
    if (genders.chance(0.4)) described[id].gender = genders.pick(['male', 'female', 'unknown'])
  }
  return smallTree(described, { couples })
}

/** The years between which something happened, and the one that was written. */
interface SlowDate {
  year: number
  first: number
  last: number
}

function slowDate(event: LifeEvent | null): SlowDate | null {
  if (event === null || event.year! < -5000) return null
  const year = event.year!
  return {
    year,
    first: event.formal?.startsWith('/') ? -Infinity : year,
    last: event.formal?.endsWith('/') ? Infinity : year,
  }
}

const isLimit = ({ first, last }: SlowDate) => first !== last

/** Slow facts about a tree, straight from its lists. */
class SlowTree {
  readonly tree: TreeData
  constructor(tree: TreeData) {
    this.tree = tree
  }

  /** With the place of their gender, unless a parent who belongs there has it. */
  parents(id: string): { role: string; id: string }[] {
    const recorded = this.tree.parentLinks
      .filter(({ childId }) => childId === id)
      .map(({ role, parentId }) => {
        const { gender } = this.person(parentId)
        const own = gender === 'male' ? 'father' : gender === 'female' ? 'mother' : role
        return { role, own, id: parentId }
      })
    const isTaken = (place: string) =>
      recorded.some(({ role, own }) => role === place && own === place)
    return recorded.map(({ role, own, id: parentId }) => ({
      role: isTaken(own) ? role : own,
      id: parentId,
    }))
  }

  /** Every path from `id` up to anybody, `id` alone included. */
  pathsUp(id: string): string[][] {
    return [
      [id],
      ...this.parents(id).flatMap((parent) => this.pathsUp(parent.id).map((path) => [id, ...path])),
    ]
  }

  pathsBetween(from: string, to: string): string[][] {
    return this.pathsUp(from).filter((path) => path.at(-1) === to)
  }

  ancestors(id: string): string[] {
    return [...new Set(this.pathsUp(id).map((path) => path.at(-1)!))]
  }

  role(childId: string, parentId: string): string {
    return this.parents(childId).find(({ id }) => id === parentId)!.role
  }

  person(id: string) {
    return this.tree.persons.find((person) => person.id === id)!
  }

  children(id: string): string[] {
    return this.tree.parentLinks
      .filter(({ parentId }) => parentId === id)
      .map(({ childId }) => childId)
  }

  /** The dates of somebody dead that the others do not contradict. */
  datesLeft(id: string): { birth: SlowDate | null; death: SlowDate | null } {
    const person = this.person(id)
    let [birth, death] = [slowDate(person.birth), slowDate(person.death)]
    if (birth && death && death.last < birth.first) {
      if (isLimit(birth) && !isLimit(death)) birth = null
      else death = null
    } else if (birth && death && death.first - birth.last > 110) {
      const expected = this.expectedBirth(id)
      const isBirthNearer =
        expected !== null && Math.abs(birth.year - expected) <= Math.abs(death.year - 60 - expected)
      const isBirthKept = isLimit(birth) === isLimit(death) ? isBirthNearer : isLimit(death)
      if (isBirthKept) death = null
      else birth = null
    }
    const bornBy = this.lastBirth(id)
    if (birth === null || isLimit(birth)) {
      if (death && death.first - bornBy > 110) death = null
      if (birth && birth.first > bornBy) birth = null
    }
    return { birth, death }
  }

  /** The year that dates somebody, and the recorded one that is told, if any. */
  years(id: string): { own: number | null; told: number | null } {
    const { living, ...person } = this.person(id)
    const [born, died] = [slowDate(person.birth), slowDate(person.death)]
    if (living) {
      const recorded = (born ?? died)?.year ?? null
      return { own: recorded ?? this.estimateOfChildren(id), told: recorded }
    }
    if (person.birth === null && person.death === null) {
      return { own: this.estimateOfChildren(id), told: null }
    }
    const { birth, death } = this.datesLeft(id)
    if (birth && !isLimit(birth)) return { own: birth.year, told: birth.year }

    /** The nearest year in which they can be born, by what is left. */
    const possible = (wanted: number) =>
      Array.from({ length: 2000 }, (_, at) => 500 + at)
        .filter((year) => !birth || (year >= birth.first && year <= birth.last))
        .filter((year) => !death || death.first - year <= 110)
        .sort((x, y) => Math.abs(x - wanted) - Math.abs(y - wanted))[0]
    const byDeath = (year: number) => (person.birth === null ? year : possible(year - 60))
    if (death && !isLimit(death)) return { own: byDeath(death.year), told: death.year }
    const latest = death?.last ?? Infinity
    const byFamily = this.estimateOfChildren(id, { byTheDead: true })
    if (byFamily !== null && byFamily <= latest) return { own: possible(byFamily), told: null }
    if (birth) {
      const wanted = birth.year <= latest ? birth.year : death!.year - 60
      return { own: possible(wanted), told: birth.year }
    }
    return death ? { own: byDeath(death.year), told: death.year } : { own: null, told: null }
  }

  /** One generation before the children, else after the parents, without the living. */
  expectedBirth(id: string): number | null {
    const byChildren = this.estimateOfChildren(id, { byTheDead: true })
    if (byChildren !== null) return byChildren
    const parents = this.parents(id).flatMap((parent) => {
      const { living, birth, death } = this.person(parent.id)
      if (living) return []
      const [born, died] = [slowDate(birth), slowDate(death)].map((date) =>
        date && date.first === date.last ? date.year : null
      )
      if (born !== null && died !== null && died - born > 110) return []
      return born ?? (died === null ? [] : died - 60)
    })
    return parents.length === 0 ? null : Math.max(...parents) + 30
  }

  /** Nobody is born after any of those below them, as far as the dead tell. */
  lastBirth(id: string): number {
    return Math.min(
      ...this.children(id).map((child) => {
        if (this.person(child).living) return this.lastBirth(child)
        const { birth, death } = this.datesLeft(child)
        if (birth && !isLimit(birth)) return birth.year
        return Math.min(birth?.last ?? Infinity, death?.last ?? Infinity, this.lastBirth(child))
      })
    )
  }

  /** The recorded year that is told. */
  year(id: string): number | null {
    return this.years(id).told
  }

  branches(path: string[]): number {
    if (path.length < 3) return 0
    const first = this.role(path[0], path[1])
    const second = this.role(path[1], path[2])
    if (first === 'father') {
      return second === 'father'
        ? GRANDPARENT_BRANCH.fathersFather
        : GRANDPARENT_BRANCH.fathersMother
    }
    return second === 'father' ? GRANDPARENT_BRANCH.mothersFather : GRANDPARENT_BRANCH.mothersMother
  }

  /** `byTheDead` for what may not depend on a year of somebody living. */
  estimateOfChildren(id: string, options = { byTheDead: false }): number | null {
    const years = this.children(id)
      .map((child) => {
        const { living, birth, death } = this.person(child)
        const isDated = birth !== null || death !== null
        const own = isDated && !(living && options.byTheDead) ? this.years(child).own : null
        return own ?? this.estimateOfChildren(child, options)
      })
      .filter((year) => year !== null)
    return years.length === 0 ? null : Math.min(...years) - 30
  }

  reliability(id: string): Reliability {
    const { living, sourceCount } = this.person(id)
    const year = this.years(id).own
    if (!living && year !== null && year < CUTOFF) return 'legendary'
    return sourceCount ? 'documented' : 'unsourced'
  }
}

const sorted = <T>(entries: Iterable<[string, T]>) =>
  [...entries].sort(([a], [b]) => (a < b ? -1 : 1))
const union = (bits: number[]) => bits.reduce((all, bit) => all | bit, 0)

function forEachTree(check: (slow: SlowTree, seed: number) => void): void {
  for (let seed = 1; seed <= TREES; seed++) check(new SlowTree(randomTree(seed)), seed)
}

test('test_generations_match_the_shortest_and_longest_enumerated_paths', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const expected = slow.ancestors(root).map((id): [string, { min: number; max: number }] => {
      const lengths = slow.pathsBetween(root, id).map((path) => path.length - 1)
      return [id, { min: Math.min(...lengths), max: Math.max(...lengths) }]
    })
    const actual = ancestorGenerations(buildTreeGraph(slow.tree), root)
    assert.deepEqual(sorted(actual), sorted(expected), `seed ${seed}`)
  })
})

test('test_path_counts_and_branches_match_the_enumerated_paths', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const graph = buildTreeGraph(slow.tree)
    const paths = slow.ancestors(root).map((id) => ({ id, all: slow.pathsBetween(root, id) }))
    assert.deepEqual(
      sorted(countAncestorPaths(graph, root)),
      sorted(paths.map(({ id, all }): [string, bigint] => [id, BigInt(all.length)])),
      `seed ${seed}`
    )
    assert.deepEqual(
      sorted(ancestorBranches(graph, root)),
      sorted(
        paths.map(({ id, all }): [string, number] => [
          id,
          union(all.map((path) => slow.branches(path))),
        ])
      ),
      `seed ${seed}`
    )
  })
})

test('test_example_paths_are_the_shortest_enumerated_paths', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const graph = buildTreeGraph(slow.tree)
    for (const id of slow.ancestors(root)) {
      const all = slow.pathsBetween(root, id).sort((a, b) => a.length - b.length)
      for (const limit of [1, 3, 1000]) {
        const found = exampleAncestorPaths(graph, root, id, limit)
        const keys = found.map((path) => path.join())
        assert.equal(new Set(keys).size, found.length, `seed ${seed}`)
        assert.ok(keys.every((key) => all.some((path) => path.join() === key)))
        assert.deepEqual(
          found.map((path) => path.length),
          all.slice(0, limit).map((path) => path.length),
          `seed ${seed}`
        )
      }
    }
  })
})

test('test_reliability_matches_the_definition', () => {
  forEachTree((slow, seed) => {
    assert.deepEqual(
      [...classifyReliability(buildTreeGraph(slow.tree), CUTOFF)],
      slow.tree.persons.map(({ id }) => [id, slow.reliability(id)]),
      `seed ${seed}`
    )
  })
})

test('test_longest_lines_match_the_best_enumerated_line_to_each_end', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const graph = buildTreeGraph(slow.tree)
    for (const ranking of ['total', 'documented'] as const) {
      const isOpen = (id: string) => ranking === 'total' || slow.reliability(id) !== 'legendary'
      const lines = slow
        .pathsUp(root)
        .filter((path) => path.every(isOpen))
        .filter((path) => !slow.parents(path.at(-1)!).some(({ id }) => isOpen(id)))
      const expected = (branch: number | null) => {
        const best = new Map<string, { generations: number; year: number }>()
        for (const path of lines) {
          if (branch !== null && slow.branches(path) !== branch) continue
          const end = path.at(-1)!
          const generations = Math.max(best.get(end)?.generations ?? 0, path.length - 1)
          best.set(end, { generations, year: slow.year(end) ?? Infinity })
        }
        return [...best]
          .sort(([idA, a], [idB, b]) => {
            if (a.generations !== b.generations) return b.generations - a.generations
            if (a.year !== b.year) return a.year < b.year ? -1 : 1
            return idA < idB ? -1 : 1
          })
          .map(([end, { generations }]) => ({ end, generations }))
      }
      const { overall, byGrandparent } = longestLines(graph, root, {
        ranking,
        limit: 100,
        cutoffYear: CUTOFF,
      })
      const lists = [
        { found: overall, branch: null },
        ...(['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'] as const).map(
          (name) => ({ found: byGrandparent[name], branch: GRANDPARENT_BRANCH[name] })
        ),
      ]
      for (const { found, branch } of lists) {
        assert.deepEqual(
          found.map(({ personIds, generations }) => ({ end: personIds.at(-1)!, generations })),
          expected(branch),
          `seed ${seed} ${ranking} ${branch}`
        )
        for (const { personIds, generations } of found) {
          assert.equal(personIds.length, generations + 1)
          assert.ok(lines.some((path) => path.join() === personIds.join()))
        }
      }
    }
  })
})

test('test_collapse_and_completeness_match_the_enumerated_positions', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const graph = buildTreeGraph(slow.tree)
    const paths = slow.pathsUp(root)
    const depth = Math.max(...paths.map((path) => path.length))
    const layers = Array.from({ length: depth }, (_, generation) => {
      const ends = paths.filter((path) => path.length === generation + 1).map((path) => path.at(-1))
      return { generation, filled: BigInt(ends.length), distinct: new Set(ends).size }
    })
    const collapse = pedigreeCollapse(graph, root)
    assert.deepEqual(
      collapse.generations,
      layers.map(({ generation, filled, distinct }) => ({
        generation,
        filledPositions: filled,
        distinctPersons: distinct,
        possiblePositions: 2n ** BigInt(generation),
      })),
      `seed ${seed}`
    )
    assert.deepEqual(
      collapse.repeatedAncestors.map(({ personId }) => personId).sort(),
      slow
        .ancestors(root)
        .filter((id) => slow.pathsBetween(root, id).length > 1)
        .sort(),
      `seed ${seed}`
    )

    const { generations, ends } = completeness(graph, root)
    assert.deepEqual(
      generations.map(({ knownAncestors }) => knownAncestors),
      layers.map(({ distinct }) => distinct),
      `seed ${seed}`
    )
    assert.deepEqual(
      ends.map(({ personId }) => personId).sort(),
      slow
        .ancestors(root)
        .filter((id) => slow.parents(id).length < 2)
        .sort(),
      `seed ${seed}`
    )
  })
})

test('test_kinship_matches_the_definitions', () => {
  forEachTree((slow, seed) => {
    const { tree } = slow
    const graph = buildTreeGraph(tree)
    const distance = (from: string, to: string) =>
      Math.min(...slow.pathsBetween(from, to).map((path) => path.length - 1))
    const isPartner = (a: string, b: string) =>
      a !== b &&
      tree.couples.some(
        ({ person1Id, person2Id }) =>
          (person1Id === a && person2Id === b) || (person1Id === b && person2Id === a)
      )

    const expected = (root: string, id: string): Kinship => {
      if (id === root) return { kind: 'self' }
      const rootAncestors = slow.ancestors(root)
      const paths = slow.pathsBetween(root, id)
      if (paths.length > 0) {
        const sides = new Set(paths.map((path) => slow.role(path[0], path[1])))
        const side = sides.size === 2 ? 'both' : sides.has('father') ? 'paternal' : 'maternal'
        const grandparentBranches = union(paths.map((path) => slow.branches(path)))
        return { kind: 'ancestor', generations: distance(root, id), side, grandparentBranches }
      }
      if (slow.ancestors(id).includes(root)) {
        return { kind: 'descendant', generations: distance(id, root) }
      }
      const parents = slow.parents(id)
      const rootParents = slow.parents(root)
      if (parents.some((parent) => rootParents.some((other) => other.id === parent.id))) {
        const everyParent = new Set([...parents, ...rootParents].map((parent) => parent.id))
        return { kind: 'sibling', half: everyParent.size > 2 }
      }
      const auntOf = parents
        .filter((parent) => rootAncestors.includes(parent.id))
        .map((parent) => distance(root, parent.id) - 1)
      if (auntOf.length > 0) return { kind: 'ancestorSibling', generations: Math.min(...auntOf) }
      if (isPartner(id, root)) return { kind: 'spouse' }
      const partnerOf = rootAncestors
        .filter((ancestor) => ancestor !== root && isPartner(id, ancestor))
        .map((ancestor) => distance(root, ancestor))
      if (partnerOf.length > 0) {
        return { kind: 'spouseOfAncestor', generations: Math.min(...partnerOf) }
      }
      const [nearest] = slow
        .ancestors(id)
        .filter((shared) => rootAncestors.includes(shared))
        .map((shared) => ({ up: distance(root, shared), down: distance(id, shared) }))
        .sort((a, b) => a.up + a.down - (b.up + b.down) || a.up - b.up)
      return nearest ? { kind: 'cousinOrOther', ...nearest } : { kind: 'unrelated' }
    }

    for (const root of tree.persons.slice(0, 5)) {
      const kinshipTo = kinshipFrom(graph, root.id)
      for (const { id } of tree.persons) {
        assert.deepEqual(kinshipTo(id), expected(root.id, id), `seed ${seed} ${root.id} ${id}`)
      }
    }
  })
})

test('test_tree_stats_match_the_enumerated_tree', () => {
  forEachTree((slow, seed) => {
    const root = slow.tree.rootPersonId
    const stats = treeStats(buildTreeGraph(slow.tree), root, CUTOFF)
    const paths = slow.pathsUp(root)
    const years = slow.tree.persons.map(({ id }) => slow.year(id)).filter((year) => year !== null)
    assert.equal(stats.distinctAncestors, slow.ancestors(root).length - 1, `seed ${seed}`)
    assert.equal(stats.deepestGeneration, Math.max(...paths.map((path) => path.length)) - 1)
    assert.equal(stats.earliest?.year ?? Infinity, Math.min(...years), `seed ${seed}`)
  })
})

test('test_every_random_tree_survives_the_snapshot', () => {
  forEachTree(({ tree }) => {
    assert.deepEqual(decodeSnapshot(encodeSnapshot(tree, 'now')), tree)
  })
})

test('test_cycles_are_cut_like_a_search_that_starts_over_after_every_cut', () => {
  const ROLES = ['father', 'mother', 'unknown'] as const
  const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  for (let seed = 1; seed <= 2000; seed++) {
    const random = new SeededRandom(seed)
    const ids = Array.from({ length: random.between(2, 9) }, (_, at) => `p${at + 1}`)
    const links = Array.from({ length: random.between(1, 16) }, (): ParentLink => ({
      childId: random.pick(ids),
      parentId: random.pick(ids),
      role: random.pick(ROLES),
      lineage: 'unknown',
      preferred: true,
    }))
    const { persons } = smallTree(
      Object.fromEntries(
        ids.map((id) => [id, { born: random.chance(0.5) ? random.between(1600, 1640) : undefined }])
      )
    )
    const year = (id: string) =>
      persons.find((person) => person.id === id)!.birth?.year ?? Number.NaN
    const rootId = random.chance(0.5) ? random.pick(ids) : undefined

    /** The first cycle that a plain recursive search runs into, as its links. */
    const firstCycle = (remaining: ParentLink[]): ParentLink[] | null => {
      const finished = new Set<string>()
      const climb = (id: string, path: ParentLink[]): ParentLink[] | null => {
        const parents = remaining
          .filter(({ childId }) => childId === id)
          .sort(
            (a, b) =>
              ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || byText(a.parentId, b.parentId)
          )
        for (const link of parents) {
          const longer = [...path, link]
          const start = longer.findIndex(({ childId }) => childId === link.parentId)
          if (start !== -1) return longer.slice(start)
          const found = finished.has(link.parentId) ? null : climb(link.parentId, longer)
          if (found) return found
        }
        finished.add(id)
        return null
      }
      for (const id of rootId ? [rootId, ...ids] : ids) {
        const found = finished.has(id) ? null : climb(id, [])
        if (found) return found
      }
      return null
    }

    let remaining = links
    const expected = new Map<ParentLink, string>()
    for (let cycle = firstCycle(remaining); cycle; cycle = firstCycle(remaining)) {
      const gap = (link: ParentLink) => year(link.parentId) - year(link.childId)
      const [worst] = cycle
        .filter((link) => gap(link) >= 0)
        .sort((a, b) => gap(b) - gap(a) || byText(a.childId, b.childId))
      const cut = worst ?? cycle.at(-1)!
      expected.set(cut, worst ? 'impossible_dates' : 'back_edge')
      remaining = remaining.filter((link) => link !== cut)
    }

    const result = cutCycles(links, { rootId, persons })
    assert.deepEqual(result.links, remaining, `seed ${seed}`)
    assert.deepEqual(
      new Map(result.warnings.map(({ cutLink, reason }) => [cutLink, reason])),
      expected,
      `seed ${seed}`
    )
    for (const { cycleLength, sampleIds, cutLink } of result.warnings) {
      assert.equal(sampleIds.length, Math.min(cycleLength, 8))
      assert.equal(sampleIds[0], cutLink.childId)
      assert.equal(sampleIds[1 % cycleLength], cutLink.parentId)
      assert.ok(
        sampleIds.every((childId, at) => {
          const parentId = sampleIds[(at + 1) % cycleLength]
          // Only the ninth person of a longer cycle is not in the sample.
          if (parentId === undefined) return at === 7
          return links.some((link) => link.childId === childId && link.parentId === parentId)
        })
      )
    }
  }
})
