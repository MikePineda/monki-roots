import {
  refusedCorrection,
  refusedCorrections,
} from '#domain/place_corrections/corrections_refusal'

const REPEATED = 'a key is written twice'
const SHAPE = '{}[],'

interface Open {
  /** `null` for a list. */
  keys: Set<string> | null
  /** The key whose value is being read. */
  key: string | null
  isKeyNext: boolean
  /** Items before this one. */
  position: number
}

/**
 * Refuses an object with the same key twice, at any level: `JSON.parse` keeps the last one
 * without a word, so half of the file could be lost. `text` must be valid JSON.
 */
export function refuseRepeatedKeys(text: string): void {
  const open: Open[] = []
  for (const token of tokensOf(text)) {
    const inside = open.at(-1)
    if (token === '{' || token === '[') {
      const isObject = token === '{'
      open.push({
        ...{ keys: isObject ? new Set() : null, key: null, isKeyNext: isObject, position: 0 },
      })
    } else if (token === '}' || token === ']') open.pop()
    else if (token === ',') {
      inside!.position++
      inside!.isKeyNext = inside!.keys !== null
    } else if (inside?.isKeyNext) {
      // An escape may write the same key in another way.
      const key = JSON.parse(token) as string
      if (inside.keys!.has(key)) throw refusal(open)
      inside.keys!.add(key)
      inside.key = key
      inside.isKeyNext = false
    }
  }
}

function refusal([file, list]: readonly Open[]) {
  const isCorrection = file.key === 'corrections' && list !== undefined && list.keys === null
  return isCorrection
    ? refusedCorrection(list.position + 1, REPEATED)
    : refusedCorrections(REPEATED)
}

/**
 * The signs that give JSON its shape and the texts between them, in order. By hand: a
 * regular expression runs out of stack in a text of some megabytes.
 */
function* tokensOf(text: string): Generator<string> {
  for (let at = 0; at < text.length; at++) {
    if (SHAPE.includes(text[at])) yield text[at]
    if (text[at] !== '"') continue
    const start = at
    do at += text[at] === '\\' ? 2 : 1
    while (text[at] !== '"')
    yield text.slice(start, at + 1)
  }
}
