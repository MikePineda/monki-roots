import { shownText } from './shown_text.ts'
import { surnameKey } from './surname_key.ts'

/** The surname field of a person, word by word. It may hold one surname or two. */
export interface RecordedSurname {
  readonly words: readonly string[]
  /** The same words folded, to compare them. */
  readonly keys: readonly string[]
  /** All the words, as shown and folded. */
  readonly text: string
  readonly key: string
}

/** `null` when the field says nothing: empty, or without a single letter ("?", "---"). */
export function recordedSurname(field: string): RecordedSurname | null {
  const words: string[] = []
  const keys: string[] = []
  for (const word of shownText(field).split(' ')) {
    const key = surnameKey(word)
    if (key === '') continue
    words.push(word)
    keys.push(key)
  }
  const text = words.join(' ')
  return /\p{L}/u.test(text) ? { words, keys, text, key: keys.join(' ') } : null
}

/** Whether the words begin with the first `count` of `start`. */
export function startsWithWords(
  words: readonly string[],
  start: readonly string[],
  count: number = start.length
): boolean {
  if (words.length < count) return false
  for (let at = 0; at < count; at++) if (words[at] !== start[at]) return false
  return true
}
