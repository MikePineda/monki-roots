import type { BranchRef } from '../branch/branch'
import type { Face } from '../face/face'

/** A relative of whoever is in the panel. */
export interface PanelRelative {
  id: string
  name: string
  face: Face
  /** Years, or what the tree says of how they are related. */
  detail?: string
  legendary?: boolean
  /** Somebody the drawing cannot go to: the row says who they are and is no button. */
  isFixed?: boolean
}

/** "Sus papás", with whoever they are. */
export interface PanelGroup {
  id: string
  label: string
  people: readonly PanelRelative[]
}

/** Whoever was chosen in a drawing, in words. */
export interface PanelPerson {
  name: string
  face: Face
  /** Years and place, one per line. */
  lines: readonly string[]
  /** What they are to the reader, as a sentence. */
  relation?: string
  branch?: BranchRef
  legendary?: boolean
  /** "Llegas así: Tú › Quimbo › Krellia". */
  way?: { label: string; steps: readonly string[] }
  /** The empty ones are left out. */
  groups: readonly PanelGroup[]
}
