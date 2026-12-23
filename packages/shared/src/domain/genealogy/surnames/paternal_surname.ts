import { NO_PERSON, personIndex } from '../tree_graph.ts'
import type { TreeGraph } from '../tree_graph.ts'
import { paternalSurnames } from './paternal_surnames.ts'
import { startsWithWords } from './recorded_surname.ts'
import { canEndSurname, isConjunction } from './surname_particles.ts'

/** `father`: his field begins with it too. `whole`: nothing tells where it ends, so it is all there is. */
export type SurnameBasis = 'father' | 'whole'

export interface PaternalSurname {
  /** As recorded for this person. */
  surname: string
  /** Folded: equal for spellings that differ in case, accents and spaces. Never shown. */
  key: string
  basis: SurnameBasis
  /** What comes after it; `null` when nothing does or nobody can tell. */
  maternal: MaternalSurname | null
}

export interface MaternalSurname {
  surname: string
  key: string
  /** The mother's own paternal surname is the same. */
  confirmed: boolean
}

/** The surname this person passes on; `null` without one. Only the father's splits a field in two. */
export function paternalSurname(graph: TreeGraph, personId: string): PaternalSurname | null {
  const row = personIndex(graph, personId)
  const { recorded, wordCounts, fromFather, keys } = paternalSurnames(graph)
  const own = recorded[row]
  if (own === null) return null
  return {
    surname: surnameOf(graph, row)!,
    key: keys[row]!,
    basis: fromFather[row] === 1 ? 'father' : 'whole',
    maternal: maternalSurname(graph, row, own.words, own.keys, wordCounts[row]),
  }
}

/** The paternal surname as recorded, by graph position. */
export function surnameOf(graph: TreeGraph, row: number): string | null {
  const { recorded, wordCounts } = paternalSurnames(graph)
  const own = recorded[row]
  if (own === null) return null
  const count = wordCounts[row]
  return count === own.words.length ? own.text : own.words.slice(0, count).join(' ')
}

function maternalSurname(
  graph: TreeGraph,
  row: number,
  words: readonly string[],
  keys: readonly string[],
  paternalWords: number
): MaternalSurname | null {
  const hasConjunction = paternalWords + 1 < keys.length && isConjunction(keys[paternalWords])
  const start = paternalWords + (hasConjunction ? 1 : 0)
  if (start >= words.length) return null
  const rest = keys.slice(start)
  return {
    surname: words.slice(start).join(' '),
    key: rest.join(' '),
    confirmed: carries(graph, graph.motherOf[row], rest),
  }
}

/** Whether these words are the person's paternal surname, or begin a field that nobody could split. */
function carries(graph: TreeGraph, row: number, keys: readonly string[]): boolean {
  const { recorded, wordCounts, fromFather } = paternalSurnames(graph)
  const own = row === NO_PERSON ? null : recorded[row]
  if (own === null || !startsWithWords(own.keys, keys)) return false
  if (wordCounts[row] === keys.length) return true
  return fromFather[row] === 0 && canEndSurname(keys[keys.length - 1])
}
