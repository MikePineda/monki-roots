import { lineCode, readLineCode } from './descendant_line'
import type { DescendantViewer } from './descendant_viewer'

/** What a device answered to "who are you?" in a tree. */
export type RememberedViewer =
  /** It was never asked, or the tree was closed since. */
  | { kind: 'unasked' }
  /** "Not now": the tree is seen as its root. */
  | { kind: 'nobody' }
  | { kind: 'person'; personId: string }
  /** Somebody the tree does not have, who said whose descendant they are. */
  | { kind: 'descendant'; of: DescendantViewer }
  /**
   * Something else to the family, or nobody of it: they see the tree from the place of the
   * person they named, `null` for nobody, and are not that person.
   */
  | { kind: 'beside'; personId: string | null }
  /**
   * The tree as somebody else sees it, for a while ("Ver el árbol como esta persona"), and
   * what the device had answered about itself, as it was kept: the way back.
   */
  | { kind: 'look'; personId: string; self: string | null }

/**
 * A descendant is kept as one text, in the place of the id of a person. It begins with a
 * space, which no id does, so a copy of the app from before this reads "somebody the tree
 * no longer has" and asks again.
 */
const DESCENDANT = ' descendant:'

/** The line, the ancestor and the other ancestor beside them: ids can hold any character. */
export function rememberedDescendant({ personId, line, partnerId }: DescendantViewer): string {
  return `${DESCENDANT}${JSON.stringify([lineCode(line), personId, partnerId])}`
}

/** Kept like a descendant, with the person they named. */
const BESIDE = ' beside:'

export function rememberedBeside(personId: string | null): string {
  return `${BESIDE}${JSON.stringify([personId])}`
}

/**
 * A look is kept as one text in the place of the viewer too, with the answer it stands
 * over inside it: so the lock, a new version, a blocked storage and the other tab treat it
 * as they treat any answer. It begins with a space, like a descendant.
 */
const LOOK = ' looking:'

/** `kept` is what the device remembers now. A look from a look keeps the first answer. */
export function rememberedLook(personId: string, kept: string | null): string {
  return `${LOOK}${JSON.stringify([personId, selfOf(kept)])}`
}

/** What the device answered about itself, whoever it looks as meanwhile. */
export function selfOf(kept: string | null): string | null {
  const remembered = readRememberedViewer(kept)
  return remembered.kind === 'look' ? remembered.self : kept
}

/**
 * `null` is a device that remembers nothing; the empty text is "not now". A descendant
 * that does not say all of it (through whom, and with whom) is nobody this tree has: the
 * device is asked again, and nothing is made up for what it did not keep.
 */
export function readRememberedViewer(kept: string | null): RememberedViewer {
  if (kept === null) return { kind: 'unasked' }
  if (kept === '') return { kind: 'nobody' }
  if (kept.startsWith(LOOK)) {
    return keptLook(kept.slice(LOOK.length)) ?? { kind: 'person', personId: kept }
  }
  if (kept.startsWith(BESIDE)) {
    return keptBeside(kept.slice(BESIDE.length)) ?? { kind: 'person', personId: kept }
  }
  if (!kept.startsWith(DESCENDANT)) return { kind: 'person', personId: kept }
  const of = keptDescendant(kept.slice(DESCENDANT.length))
  return of === null ? { kind: 'person', personId: kept } : { kind: 'descendant', of }
}

function keptBeside(text: string): RememberedViewer | null {
  const kept = parsed(text)
  if (!Array.isArray(kept) || kept.length !== 1) return null
  const [personId] = kept as unknown[]
  const isWhole = personId === null || (typeof personId === 'string' && personId !== '')
  return isWhole ? { kind: 'beside', personId } : null
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** A look over a look was never written: it says nothing, like any text that is not whole. */
function keptLook(text: string): RememberedViewer | null {
  const kept = parsed(text)
  if (!Array.isArray(kept) || kept.length !== 2) return null
  const [personId, self] = kept as unknown[]
  if (typeof personId !== 'string' || personId === '') return null
  if (self !== null && (typeof self !== 'string' || self.startsWith(LOOK))) return null
  return { kind: 'look', personId, self }
}

function keptDescendant(text: string): DescendantViewer | null {
  const kept = parsed(text)
  if (!Array.isArray(kept) || kept.length !== 3) return null
  const [code, personId, partnerId] = kept as unknown[]
  const line = readLineCode(code)
  const isPartner = partnerId === null || (typeof partnerId === 'string' && partnerId !== personId)
  if (line === null || typeof personId !== 'string' || personId === '' || !isPartner) return null
  return { personId, line, partnerId }
}
