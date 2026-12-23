import { NO_PERSON } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { recordedSurname, startsWithWords } from './recorded_surname.ts'
import type { RecordedSurname } from './recorded_surname.ts'
import { canEndSurname, isConjunction } from './surname_particles.ts'

/** Which part of each surname field is the one passed on, by graph position. */
export interface PaternalSurnames {
  /** `null` for whoever has no surname. */
  readonly recorded: readonly (RecordedSurname | null)[]
  /** How many of its first words are the paternal surname; 0 without one. */
  readonly wordCounts: Int32Array
  /** 1 when the father's own field has the same surname first. */
  readonly fromFather: Uint8Array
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

function read({ persons, fatherOf, topologicalOrder }: TreeGraph): PaternalSurnames {
  const recorded = new Array<RecordedSurname | null>(persons.length).fill(null)
  const wordCounts = new Int32Array(persons.length)
  const fromFather = new Uint8Array(persons.length)
  const keys = new Array<string | null>(persons.length).fill(null)
  // A tree repeats its texts, and folding one is the slow part.
  const byField = new Map<string, RecordedSurname | null>()

  // From the top down: the father is final when the turn of the child comes.
  for (let at = topologicalOrder.length - 1; at >= 0; at--) {
    const row = topologicalOrder[at]
    const field = persons[row].surname
    let own = byField.get(field)
    if (own === undefined) byField.set(field, (own = recordedSurname(field)))
    if (own === null) continue
    recorded[row] = own
    wordCounts[row] = own.words.length
    keys[row] = own.key

    const father = fatherOf[row]
    const fathers = father === NO_PERSON ? null : recorded[father]
    if (fathers === null) continue
    if (startsWithWords(own.keys, fathers.keys, wordCounts[father])) {
      fromFather[row] = 1
      wordCounts[row] = wordCounts[father]
      keys[row] = keys[father]
    } else if (fromFather[father] === 0) {
      // His own field may hold two surnames that nobody could tell apart.
      const shared = sharedSurnameWords(own.keys, fathers.keys)
      if (shared === 0) continue
      fromFather[row] = 1
      wordCounts[row] = shared
      keys[row] = own.keys.slice(0, shared).join(' ')
    }
  }
  return { recorded, wordCounts, fromFather, keys }
}

/**
 * The first words that both fields share, when they can be a surname: "Glim Tarn"
 * and "Glim Fizz" share one, "de la Tarn" and "de la Fizz" or "Duke of Tarn" and
 * "Duke of Fizz" none.
 */
function sharedSurnameWords(a: readonly string[], b: readonly string[]): number {
  let count = 0
  while (count < a.length && count < b.length && a[count] === b[count]) count++
  while (count > 0 && isConjunction(a[count - 1])) count--
  return count > 0 && canEndSurname(a[count - 1]) ? count : 0
}
