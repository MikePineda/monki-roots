import type { Person } from '@monkiroots/shared'
import { foldName } from './folded_name'

export interface SurnameCount {
  /** As most people in the tree write it. */
  surname: string
  count: number
}

interface IndexedSurname extends SurnameCount {
  folded: string
}

/** Every surname once, whatever its accents and case, the most common first. */
export type SurnameIndex = readonly IndexedSurname[]

export function buildSurnameIndex(persons: readonly Person[]): SurnameIndex {
  const spellings = new Map<string, Map<string, number>>()
  for (const { surname } of persons) {
    const folded = foldName(surname)
    if (folded === '') continue
    let counts = spellings.get(folded)
    if (counts === undefined) spellings.set(folded, (counts = new Map()))
    counts.set(surname.trim(), (counts.get(surname.trim()) ?? 0) + 1)
  }
  return Array.from(spellings, ([folded, counts]) => {
    const [[surname]] = [...counts].sort(([, a], [, b]) => b - a)
    return { folded, surname, count: [...counts.values()].reduce((sum, count) => sum + count) }
  }).sort((a, b) => b.count - a.count || (a.folded < b.folded ? -1 : 1))
}

export function commonSurnames(index: SurnameIndex, limit: number): SurnameCount[] {
  return index.slice(0, limit).map(({ surname, count }) => ({ surname, count }))
}

/** Surnames spelled almost like a word of `text`, the closest first. */
export function similarSurnames(index: SurnameIndex, text: string, limit: number): SurnameCount[] {
  const folded = foldName(text)
  // Two letters are close to everything.
  const words = [...new Set([folded, ...folded.split(' ')])].filter(({ length }) => length > 2)
  return index
    .map((entry) => ({ entry, distance: Math.min(...words.map((word) => closeness(word, entry))) }))
    .filter(({ distance }) => distance < Infinity)
    .sort((a, b) => a.distance - b.distance || b.entry.count - a.entry.count)
    .slice(0, limit)
    .map(({ entry: { surname, count } }) => ({ surname, count }))
}

/** Letters to change; `Infinity` when there are more than one in three. */
function closeness(word: string, { folded }: IndexedSurname): number {
  const most = Math.max(1, Math.floor(word.length / 3))
  if (Math.abs(word.length - folded.length) > most) return Infinity
  const distance = editDistance(word, folded)
  return distance <= most ? distance : Infinity
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, at) => at)
  for (let row = 1; row <= a.length; row++) {
    const current = [row]
    for (let column = 1; column <= b.length; column++) {
      const change = previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1)
      current.push(Math.min(change, previous[column] + 1, current[column - 1] + 1))
    }
    previous = current
  }
  return previous[b.length]
}
