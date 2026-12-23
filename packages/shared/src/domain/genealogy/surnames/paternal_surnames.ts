import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { recordedSurname, startsWithWords } from './recorded_surname.ts'
import type { RecordedSurname } from './recorded_surname.ts'
import {
  fatherWordsInChildren,
  motherWordsInChildren,
  wordsBeforeSurname,
} from './surname_evidence.ts'
import type { ChildOfMother } from './surname_evidence.ts'

/**
 * Whose field tells where the paternal surname ends: the father's begins with it
 * too; without his, the mother's surname comes after it, or the children carry
 * it. `whole`: nobody's does, so the field counts as one surname. With `father`
 * the `keys` of both are the same, so everybody in a thread carries one surname.
 */
export type SurnameBasis = 'father' | 'mother' | 'children' | 'whole'

/** Which part of each surname field is the one passed on, by graph position. */
export interface PaternalSurnames {
  /** `null` for whoever has no surname. */
  readonly recorded: readonly (RecordedSurname | null)[]
  /** How many of its first words are the paternal surname; 0 without one. */
  readonly wordCounts: Int32Array
  /** `null` without a surname. With `father` his field has the same surname first. */
  readonly bases: readonly (SurnameBasis | null)[]
  /** The paternal surname, folded; `null` without one. */
  readonly keys: readonly (string | null)[]
}

const answers = new WeakMap<TreeGraph, PaternalSurnames>()

/** Of everybody in the tree, read once for each graph, which never changes. */
export function paternalSurnames(graph: TreeGraph): PaternalSurnames {
  let answer = answers.get(graph)
  if (answer === undefined) answers.set(graph, (answer = read(graph)))
  return answer
}

interface Split {
  basis: SurnameBasis
  words: number
}

function read(graph: TreeGraph): PaternalSurnames {
  const { persons, fatherOf, motherOf, topologicalOrder } = graph
  const recorded = recordedSurnames(graph)
  const wordCounts = new Int32Array(persons.length)
  const bases = new Array<SurnameBasis | null>(persons.length).fill(null)
  const keys = new Array<string | null>(persons.length).fill(null)

  const splitAt = (own: RecordedSurname, words: number): Split =>
    words > 0 ? { basis: 'children', words } : { basis: 'whole', words: own.keys.length }

  /**
   * It asks for the answers of the parents only. Of children it reads the fields
   * as recorded, so no answer ever waits for itself.
   */
  const split = (row: number, own: RecordedSurname): Split => {
    const father = fatherOf[row]
    const fathers = father === NO_PERSON ? null : recorded[father]
    if (fathers !== null) {
      if (startsWithWords(own.keys, fathers.keys, wordCounts[father])) {
        return { basis: 'father', words: wordCounts[father] }
      }
      // He carries another surname. What this one passes on is told below, as at the top of a line.
      return splitAt(
        own,
        fatherWordsInChildren(own.keys, fieldsOfHisChildren(graph, recorded, row))
      )
    }
    const mother = motherOf[row]
    const mothers = mother === NO_PERSON ? null : recorded[mother]
    if (mothers !== null) {
      const words = wordsBeforeSurname(own.keys, mothers.keys.slice(0, wordCounts[mother]))
      if (words > 0) return { basis: 'mother', words }
    }
    return splitAt(own, wordsInChildren(graph, recorded, row, own))
  }

  // From the top down: both parents are final when the turn of the child comes.
  for (let at = topologicalOrder.length - 1; at >= 0; at--) {
    const row = topologicalOrder[at]
    const own = recorded[row]
    if (own === null) continue
    const { basis, words } = split(row, own)
    bases[row] = basis
    wordCounts[row] = words
    keys[row] = words === own.keys.length ? own.key : own.keys.slice(0, words).join(' ')
  }
  return { recorded, wordCounts, bases, keys }
}

function recordedSurnames({ persons }: TreeGraph): (RecordedSurname | null)[] {
  // A tree repeats its texts, and folding one is the slow part.
  const byField = new Map<string, RecordedSurname | null>()
  return persons.map(({ surname }) => {
    let recorded = byField.get(surname)
    if (recorded === undefined) byField.set(surname, (recorded = recordedSurname(surname)))
    return recorded
  })
}

function fieldsOfHisChildren(
  { childrenOf: { offsets, values }, fatherOf }: TreeGraph,
  recorded: readonly (RecordedSurname | null)[],
  row: number
): (readonly string[])[] {
  const fields: (readonly string[])[] = []
  for (let at = offsets[row]; at < offsets[row + 1]; at++) {
    const field = fatherOf[values[at]] === row ? recorded[values[at]]?.keys : undefined
    if (field !== undefined) fields.push(field)
  }
  return fields
}

function wordsInChildren(
  graph: TreeGraph,
  recorded: readonly (RecordedSurname | null)[],
  row: number,
  { keys }: RecordedSurname
): number {
  const ofFather = fieldsOfHisChildren(graph, recorded, row)
  if (ofFather.length > 0) return fatherWordsInChildren(keys, ofFather)
  const { childrenOf, fatherOf } = graph
  const ofMother: ChildOfMother[] = []
  for (let at = childrenOf.offsets[row]; at < childrenOf.offsets[row + 1]; at++) {
    const child = childrenOf.values[at]
    const field = recorded[child]?.keys
    if (field !== undefined)
      ofMother.push({ field, father: recorded[fatherOf[child]]?.keys ?? null })
  }
  return motherWordsInChildren(keys, ofMother)
}
