import { foldPlaceName } from './place_name_folding.ts'

/** One of the names between commas, ready to be looked up. */
export interface PlacePart {
  /** Folded, from the whole text to the barest name: try them in this order. */
  spellings: PlaceSpelling[]
  /** Whether whoever wrote it had doubts, or meant somewhere around it. */
  hedged: boolean
}

export interface PlaceSpelling {
  name: string
  /** Whether a word of doubt had to go to get to this name. */
  hedged: boolean
}

const DOUBT_MARKS = /[?¿()[\]{}]/
const BRACKETED = /\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/g

/** All of these match folded text. */
const HEDGE =
  /^(?:of|near|cerca del?|del?|alrededor de|around|prob|probably|probablemente|poss|possibly|posiblemente|perhaps|maybe|quizas?|tal vez|about|abt|aprox|aproximadamente|circa|ca) (?=.)/
const ARTICLE = /^(?:the|el|la|los|las|le|les|l|die|der|das) (?=.)/
/** `Reino de`, `State of`: they say what a place is, not which. */
const DESIGNATION =
  /^(?:kingdom|duchy|grand duchy|county|earldom|principality|republic|state|province|region|empire|territory|reino|ducado|gran ducado|condado|principado|republica|estado|provincia|region|imperio|territorio|royaume|duche|comte|konigreich|herzogtum) (?:of|del?|du|von) (?=.)/
const TRAILING_DESIGNATION = /(?<=.) (?:state|province|provincia)$/
/** Capitalised, `De` and `Del` belong to names: `De Soto`, `Del Norte`. */
const NAME_PARTICLE = /^\s*D[Ee][Ll]?\s/
/** An empty part between two commas says nothing; `?` or `unknown` is a doubt. */
const SAYS_SOMETHING = /[\p{L}?¿]/u
const NO_NAME = new Set(['', 'unknown', 'desconocido', 'desconocida', 'desconocidos'])

/** The parts that name something, left to right, and whether an empty one had a doubt. */
export function readPlaceParts(text: string): { parts: PlacePart[]; hedged: boolean } {
  const parts: PlacePart[] = []
  let hedged = false
  for (const written of text.split(/[,;]/)) {
    const part = readPart(written)
    if (part === null) hedged ||= SAYS_SOMETHING.test(written)
    else {
      parts.push(part)
      hedged ||= part.hedged
    }
  }
  return { parts, hedged }
}

function readPart(written: string): PlacePart | null {
  const marked = DOUBT_MARKS.test(written)
  const whole = foldPlaceName(written)
  if (NO_NAME.has(whole)) return null

  const spellings = barerSpellings(whole)
  if (marked) {
    const outside = foldPlaceName(written.replace(BRACKETED, ' '))
    if (outside !== whole && outside !== '') spellings.push(...barerSpellings(outside))
  }
  return { spellings, hedged: marked || (HEDGE.test(whole) && !NAME_PARTICLE.test(written)) }
}

function barerSpellings(whole: string): PlaceSpelling[] {
  const spellings: PlaceSpelling[] = [{ name: whole, hedged: false }]
  let name = whole
  let hedged = false
  for (;;) {
    let barer = name.replace(HEDGE, '')
    if (barer !== name) hedged = true
    else barer = name.replace(ARTICLE, '')
    if (barer === name) barer = name.replace(DESIGNATION, '')
    if (barer === name) barer = name.replace(TRAILING_DESIGNATION, '')
    if (barer === name) return spellings
    name = barer
    spellings.push({ name, hedged })
  }
}
