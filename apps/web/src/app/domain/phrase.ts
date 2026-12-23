/** A text of the catalogs and what goes in its blanks, ready for the `transloco` pipe. */
export interface Phrase {
  key: string
  params: Record<string, string>
}

/** The same when what goes in a blank may be a text of the catalogs too. For `PhraseTexts`. */
export interface NestedPhrase {
  key: string
  params: Record<string, string | NestedPhrase>
}
