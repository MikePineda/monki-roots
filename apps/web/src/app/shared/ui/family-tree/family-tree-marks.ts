import type { PortraitSource } from '../portrait/portrait.component'

/**
 * Somebody, the way to where somebody is drawn already, a parent nobody recorded, both of
 * them, or the way to what is not drawn.
 */
export type TreeMarkKind = 'person' | 'reference' | 'unknown' | 'outside' | 'end' | 'more'

/** What a card offers besides itself, in words. */
export type TreeMarkAction = 'repeated' | 'parents'

/** One place of an `rt-family-tree`. */
export interface TreeMark {
  /** Of the place: nobody else has it in the drawing. */
  id: string
  /** Of the person: a reference has the one of whom it stands for. */
  key: string
  kind: TreeMarkKind
  /** Full name, or what the mark says: "no se sabe", "262 generaciones más". */
  name: string
  /** For a small card, the fullest first; the first one that fits is shown. */
  shortNames: readonly string[]
  /** Given name and first surname, the fullest first, for a small card with room for two lines. */
  cardNames?: readonly string[]
  /** What the frame holds without a portrait: one or two letters. */
  initials?: string
  /** Years, and a remark under them. */
  lines: readonly string[]
  /** Everything about it, for whoever does not see where it stands. */
  label: string
  portrait?: PortraitSource
  legendary?: boolean
  /** Of a reference: the place where the person is, drawn or not. */
  home?: string
  actions?: readonly { id: TreeMarkAction; label: string }[]
}

/** Above the focus. The first one is the focus; a father goes right before the mother. */
export interface TreeAncestor extends TreeMark {
  /** 0 for the focus. */
  generation: number
  /** Where the child is in the list; -1 for the focus. */
  child: number
}

export interface TreeChild extends TreeMark {
  /** Which partner is the other parent; -1 when nobody knows. */
  partner: number
}

export interface TreeDrawing {
  ancestors: readonly TreeAncestor[]
  partners: readonly TreeMark[]
  children: readonly TreeChild[]
  /** Generations that were drawn before anything grew on them; all of them without it. */
  start?: number
  /** Changes each time that something grows on the same drawing, or folds. */
  growth?: number
}
