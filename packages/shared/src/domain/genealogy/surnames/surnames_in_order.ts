import type { ParentStep } from '../ahnentafel.ts'
import type { GrandparentBranch } from '../ancestor_paths.ts'
import { isPlaceOutside } from '../place_outside.ts'
import { isRecorded, NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { surnameOf } from './paternal_surname.ts'
import { paternalSurnames } from './paternal_surnames.ts'
import type { SurnameBasis } from './paternal_surnames.ts'
import { shownText } from './shown_text.ts'

/** Higher levels are counted and not listed: 1,024 surnames are more than anybody recites. */
export const LAST_LISTED_SURNAME_LEVEL = 10

/** One of "your eight surnames". */
export interface SurnameInOrder {
  /** From the viewer up to the ancestor who carries it. */
  path: ParentStep[]
  /** The grandparent on that path; `null` in level 1. */
  branch: GrandparentBranch | null
  /** `null` when the tree does not have them. */
  ancestor: { personId: string; name: string; generation: number } | null
  /**
   * The place is not one the tree could fill: it is that of somebody who is no record, or
   * it is above one of them where no record leads. Never a gap that somebody left.
   */
  outside: boolean
  /** `null` is unknown: without an `ancestor` nobody is recorded, with one they have no surname. */
  surname: string | null
  key: string | null
  /** The whole field of the ancestor, which may go on with another surname. */
  recorded: string | null
  /** `whole`: the field may hold two surnames and no relative tells them apart. */
  basis: SurnameBasis | null
  /** Position in the list of the first entry with the same surname, when this is not the first. */
  repeats: number | null
}

/** Counts of positions. They have no limit, so JSON cannot carry them; a structured clone can. */
export interface SurnameLevelSummary {
  generation: number
  /** 2 to the power of the generation: `known + unknown`. */
  positions: bigint
  known: bigint
  unknown: bigint
  /** Of the unknown ones, those with an ancestor who has no surname. */
  withoutSurname: bigint
  /** Different surnames. */
  distinct: number
}

export interface SurnamesInOrder {
  summary: SurnameLevelSummary
  /** `null` when no ancestor is known there, or above `LAST_LISTED_SURNAME_LEVEL`. */
  surnames: SurnameInOrder[] | null
}

/**
 * The surnames of one generation in the traditional order: those of the father
 * one level below, interleaved with the mother's. Throws `RangeError` for a
 * generation that is not a whole number from 1 up.
 */
export function surnamesInOrder(
  graph: TreeGraph,
  viewerId: string,
  generation: number
): SurnamesInOrder {
  if (!Number.isSafeInteger(generation) || generation < 1) {
    throw new RangeError('Surnames start at generation 1')
  }
  const viewer = personIndex(graph, viewerId)
  const paths = pathsToGeneration(graph, viewer, generation)
  const isListed = paths.size > 0 && generation <= LAST_LISTED_SURNAME_LEVEL
  return {
    summary: summaryOf(graph, generation, paths),
    surnames: isListed ? listOf(graph, viewer, generation) : null,
  }
}

/** How many paths lead to each person of that generation; empty when nobody is known there. */
function pathsToGeneration(
  { fatherOf, motherOf }: TreeGraph,
  viewer: number,
  generation: number
): ReadonlyMap<number, bigint> {
  let current = new Map([[viewer, 1n]])
  for (let level = 1; level <= generation && current.size > 0; level++) {
    const above = new Map<number, bigint>()
    for (const [row, paths] of current) {
      for (const parent of [fatherOf[row], motherOf[row]]) {
        if (parent !== NO_PERSON) above.set(parent, (above.get(parent) ?? 0n) + paths)
      }
    }
    current = above
  }
  return current
}

function summaryOf(
  graph: TreeGraph,
  generation: number,
  pathsTo: ReadonlyMap<number, bigint>
): SurnameLevelSummary {
  const { keys } = paternalSurnames(graph)
  const different = new Set<string>()
  let known = 0n
  let withoutSurname = 0n
  for (const [row, paths] of pathsTo) {
    // Whoever is no record is no ancestor without a surname: the place is one nobody is known in.
    if (!isRecorded(graph, row)) continue
    const key = keys[row]
    if (key === null) {
      withoutSurname += paths
    } else {
      known += paths
      different.add(key)
    }
  }
  const positions = 1n << BigInt(generation)
  const unknown = positions - known
  return { generation, positions, known, unknown, withoutSurname, distinct: different.size }
}

function listOf(graph: TreeGraph, viewer: number, generation: number): SurnameInOrder[] {
  const { fatherOf, motherOf } = graph
  const parentsBy = (parentOf: Int32Array, rows: readonly number[]) =>
    rows.map((row) => (row === NO_PERSON ? NO_PERSON : parentOf[row]))
  // All the fathers of one level and then all its mothers is the same as
  // interleaving the lists of the two parents, without recursion.
  let rows = [viewer]
  for (let level = 1; level <= generation; level++) {
    rows = [...parentsBy(fatherOf, rows), ...parentsBy(motherOf, rows)]
  }
  const firstWith = new Map<string, number>()
  return rows.map((row, position) => {
    const entry = entryAt(graph, row, position, generation, firstWith)
    return { ...entry, outside: isPlaceOutside(graph, viewer, entry.path) }
  })
}

function entryAt(
  graph: TreeGraph,
  row: number,
  position: number,
  generation: number,
  firstWith: Map<string, number>
): Omit<SurnameInOrder, 'outside'> {
  const path = Array.from({ length: generation }, (_, step): ParentStep =>
    ((position >> step) & 1) === 0 ? 'father' : 'mother'
  )
  const place = { path, branch: branchOf(path) }
  const unknown = { surname: null, key: null, recorded: null, basis: null, repeats: null }
  if (row === NO_PERSON || !isRecorded(graph, row)) return { ...place, ancestor: null, ...unknown }

  const { id, displayName } = graph.persons[row]
  const ancestor = { personId: id, name: shownText(displayName), generation }
  const { keys, bases, recorded } = paternalSurnames(graph)
  const key = keys[row]
  if (key === null) return { ...place, ancestor, ...unknown }

  const first = firstWith.get(key)
  if (first === undefined) firstWith.set(key, position)
  return {
    ...place,
    ancestor,
    surname: surnameOf(graph, row),
    key,
    recorded: recorded[row]!.text,
    basis: bases[row],
    repeats: first ?? null,
  }
}

function branchOf([parent, grandparent]: readonly ParentStep[]): GrandparentBranch | null {
  if (grandparent === undefined) return null
  if (parent === 'father') return grandparent === 'father' ? 'fathersFather' : 'fathersMother'
  return grandparent === 'father' ? 'mothersFather' : 'mothersMother'
}
