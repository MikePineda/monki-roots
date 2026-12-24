import type { Person } from '../genealogy/tree_graph.ts'
import { foldName } from './folded_name.ts'

/** The folded names of each person, by position; a space goes before every word. */
export type NameIndex = readonly string[]

export function buildNameIndex(persons: readonly Person[]): NameIndex {
  return persons.map(({ givenName, surname, displayName }) => {
    const shown = foldName(displayName)
    const parts = foldName(`${givenName} ${surname}`)
    return shown === parts ? ` ${shown}` : ` ${shown} ${parts}`
  })
}

const UNREACHABLE = 2 ** 24
/** Added when some word of the search is only found inside a word of the name. */
const INNER_MATCH = 2 ** 25

/**
 * Positions of the persons whose name has every word of `text`, best first:
 * names with words that begin like that, then the smallest distance, then by
 * name. `distances` has -1 for persons out of reach.
 */
export function searchNames(
  index: NameIndex,
  distances: Int32Array,
  text: string,
  limit: number
): number[] {
  const folded = foldName(text)
  if (folded === '' || limit < 1) return []
  const words = folded.split(' ')
  const wordStarts = words.map((word) => ` ${word}`)

  const best: { row: number; score: number }[] = []
  const isBetter = (row: number, score: number, than: { row: number; score: number }) =>
    score !== than.score
      ? score < than.score
      : index[row] !== index[than.row]
        ? index[row] < index[than.row]
        : row < than.row

  for (const [row, names] of index.entries()) {
    if (!words.every((word) => names.includes(word))) continue
    const distance = distances[row] === -1 ? UNREACHABLE : distances[row]
    const score = wordStarts.every((start) => names.includes(start))
      ? distance
      : INNER_MATCH + distance
    // Only the best `limit` are kept in order: a common name matches thousands.
    if (best.length === limit && !isBetter(row, score, best[limit - 1])) continue
    let at = best.length
    while (at > 0 && isBetter(row, score, best[at - 1])) at--
    best.splice(at, 0, { row, score })
    if (best.length > limit) best.pop()
  }
  return best.map(({ row }) => row)
}
