import { readSearchText } from '../tree/search_text'

/** What names a surname on this page: what is typed, and the one that is open. */
export interface SurnamesEntry {
  text: string
  /** The key of the open surname; empty when none is. */
  selected: string
}

/** No field of one line can hold it. */
const SEPARATOR = '\n'

/**
 * Both in one text for `EntryText`, which keeps it beside the address and voids it
 * when the tree is closed. A plain text, such as the one a link brings, is a search.
 */
export function surnamesEntryText({ text, selected }: SurnamesEntry): string {
  return selected === '' ? text : `${text}${SEPARATOR}${selected}`
}

export function readSurnamesEntry(entry: string): SurnamesEntry {
  const [text, selected = ''] = entry.split(SEPARATOR)
  return { text: readSearchText(text), selected: selected.trim() }
}
