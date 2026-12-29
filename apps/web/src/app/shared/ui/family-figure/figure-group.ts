import type { Face } from '../face/face'

/** Somebody of the family in the figure. */
export interface FigurePerson {
  id: string
  /** Under the face: the given name, or the words that stand for it. */
  name: string
  /** Said aloud in place of `name`, when it is longer. */
  fullName?: string
  /** What they are to the reader, or to whoever the page is about: "tu papá", "su hija". */
  relation: string
  face: Face
  /** Their page. Somebody who is not in the tree has none. */
  link?: string
  /** Past the legendary line: the name in italics. */
  legendary?: boolean
}

/** "Sus papás", with whoever they are. */
export interface FigureGroup {
  id: string
  /** What the group is: read aloud, and seen where the figure becomes a list. */
  label: string
  people: readonly FigurePerson[]
}
