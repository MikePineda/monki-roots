import { isDescendantLine, type DescendantLine, type DescendantSteps } from './descendant_line'

/**
 * Somebody the tree does not have, by the nearest person it does: their mother or father
 * (1 step), a grandparent (2) or a great-grandparent (3), and through whom. Nothing else
 * is known of them, and nothing of it is a guess: who cannot say all of it is no viewer.
 */
export interface DescendantViewer {
  /** The ancestor who is in the tree. */
  personId: string
  /**
   * From the viewer up to that ancestor: each one is the mother or the father of the one
   * below. The last step is the ancestor, and counts where the tree does not know their gender.
   */
  line: DescendantLine
  /**
   * Who had with that ancestor the child the viewer descends from, when the tree has them
   * too; `null` when it does not, or it is nobody the viewer descends from.
   */
  partnerId: string | null
}

export function descendantSteps({ line }: Pick<DescendantViewer, 'line'>): DescendantSteps {
  return line.length as DescendantSteps
}

/** Takes anything: it is read from storage and from a message. */
export function isDescendantViewer(value: unknown): value is DescendantViewer {
  if (typeof value !== 'object' || value === null) return false
  const { personId, line, partnerId } = value as Record<string, unknown>
  const isPartner = partnerId === null || (typeof partnerId === 'string' && partnerId !== personId)
  return typeof personId === 'string' && isDescendantLine(line) && isPartner
}

export function isSameDescendant(a: DescendantViewer | null, b: DescendantViewer | null): boolean {
  if (a === null || b === null) return a === b
  return a.personId === b.personId && a.partnerId === b.partnerId && a.line.join() === b.line.join()
}
