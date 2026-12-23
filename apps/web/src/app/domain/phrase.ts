/** A text of the catalogs and what goes in its blanks, ready for the `transloco` pipe. */
export interface Phrase {
  key: string
  params: Record<string, string>
}
