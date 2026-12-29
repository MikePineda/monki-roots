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
 * A descendant is kept as one text, in the place of the id of a person. It begins with a
 * space, which no id does, so a copy of the app from before this reads "somebody the tree
 * no longer has" and asks again.
 */
const DESCENDANT = ' descendant:'

/** The line, the ancestor and the other ancestor beside them: ids can hold any character. */
export function rememberedDescendant({ personId, line, partnerId }: DescendantViewer): string {
  return `${DESCENDANT}${JSON.stringify([lineCode(line), personId, partnerId])}`
}

/**
 * `null` is a device that remembers nothing; the empty text is "not now". A descendant
 * that does not say all of it (through whom, and with whom) is nobody this tree has: the
 * device is asked again, and nothing is made up for what it did not keep.
 */
export function readRememberedViewer(kept: string | null): RememberedViewer {
  if (kept === null) return { kind: 'unasked' }
  if (kept === '') return { kind: 'nobody' }
  if (!kept.startsWith(DESCENDANT)) return { kind: 'person', personId: kept }
  const of = keptDescendant(kept.slice(DESCENDANT.length))
  return of === null ? { kind: 'person', personId: kept } : { kind: 'descendant', of }
}

function keptDescendant(text: string): DescendantViewer | null {
  let kept: unknown
  try {
    kept = JSON.parse(text)
  } catch {
    return null
  }
  if (!Array.isArray(kept) || kept.length !== 3) return null
  const [code, personId, partnerId] = kept as unknown[]
  const line = readLineCode(code)
  const isPartner = partnerId === null || (typeof partnerId === 'string' && partnerId !== personId)
  if (line === null || typeof personId !== 'string' || personId === '' || !isPartner) return null
  return { personId, line, partnerId }
}
