/** The person of the tree that a note speaks of, as the page that offers it knows them. */
export interface NoteAbout {
  id: string
  /** The name, or what stands for it. */
  name: string
  legendary: boolean
}
