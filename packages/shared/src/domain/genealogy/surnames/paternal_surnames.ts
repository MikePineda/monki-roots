import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { recordedSurname, startsWithWords } from './recorded_surname.ts'
import type { RecordedSurname } from './recorded_surname.ts'
import {
  fatherWordsInChildren,
  motherWordsInChildren,
  sharedSurnameWords,
  wordsBeforeSurname,
} from './surname_evidence.ts'

/**
 * Whose field tells where the paternal surname ends: the father's begins with it
 * too; without his, the mother's surname comes after it, or the children carry
 * it. `whole`: nobody's does, so the field counts as one surname.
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
      // His own field may hold two surnames that nobody could tell apart.
      const shared = bases[father] === 'whole' ? sharedSurnameWords(own.keys, fathers.keys) : 0
      return shared > 0
        ? { basis: 'father', words: shared }
        : { basis: 'whole', words: own.keys.length }
    }
    const mother = motherOf[row]
    const mothers = mother === NO_PERSON ? null : recorded[mother]
    if (mothers !== null) {
      const words = wordsBeforeSurname(own.keys, mothers.keys.slice(0, wordCounts[mother]))
      if (words > 0) return { basis: 'mother', words }
    }
    const words = wordsInChildren(graph, recorded, row, own)
    return words > 0 ? { basis: 'children', words } : { basis: 'whole', words: own.keys.length }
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

function wordsInChildren(
  { childrenOf: { offsets, values }, fatherOf }: TreeGraph,
  recorded: readonly (RecordedSurname | null)[],
  row: number,
  { keys }: RecordedSurname
): number {
  const ofFather: (readonly string[])[] = []
  const ofMother: { field: readonly string[]; father: readonly string[] | null }[] = []
  for (let at = offsets[row]; at < offsets[row + 1]; at++) {
    const child = values[at]
    const field = recorded[child]?.keys
    if (field === undefined) continue
    const father = fatherOf[child]
    if (father === row) ofFather.push(field)
    else ofMother.push({ field, father: recorded[father]?.keys ?? null })
  }
  return ofFather.length > 0
    ? fatherWordsInChildren(keys, ofFather)
    : motherWordsInChildren(keys, ofMother)
}
