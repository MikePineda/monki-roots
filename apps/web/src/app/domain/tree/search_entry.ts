import { readSearchText } from './search_text'

/** What the page that searches keeps in its entry of the history. */
export interface SearchEntry {
  text: string
  /** Every answer is shown, and not only the closest ones. */
  all: boolean
}

/** No field of one line can hold it. */
const ALL = '\nall'

/**
 * Both in one text for `EntryText`, which keeps it beside the address and voids it when the
 * tree is closed. A plain text, such as the one a link brings, shows the closest answers.
 */
export function searchEntryText({ text, all }: SearchEntry): string {
  return text === '' || !all ? text : `${text}${ALL}`
}

export function readSearchEntry(entry: string): SearchEntry {
  const all = entry.endsWith(ALL)
  return { text: readSearchText(all ? entry.slice(0, -ALL.length) : entry), all }
}
