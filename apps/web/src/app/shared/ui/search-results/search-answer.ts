import type { BranchRef } from '../branch/branch'
import type { Face } from '../face/face'
import type { FoundRange } from '../person-row/found-parts'

/** Where an answer leads; `state` goes with the navigation and into no address. */
export interface AnswerLink {
  link: string
  state?: Record<string, unknown>
}

/** Somebody the search found. */
export interface FoundPerson extends AnswerLink {
  id: string
  name: string
  face: Face
  /** Years and what they are to the reader: "1931–c. 1974 · tu abuela". */
  detail: string
  branch?: BranchRef
  legendary?: boolean
  /** The letters that were looked for. */
  found?: readonly FoundRange[]
}

/** A surname with the word that was looked for in it. */
export interface FoundSurname extends AnswerLink {
  surname: string
  /** "Un apellido · 31 antepasados". */
  detail: string
}
