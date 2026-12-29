/** The two lists of the inbox: who came in, and the notes. */
export const INBOX_LISTS = ['entries', 'notes'] as const
export type InboxList = (typeof INBOX_LISTS)[number]

/**
 * Which one an address asks for (`?list=notes`), so that going to a person and back finds
 * the same one. It says nothing of what is in it.
 */
export function inboxList(asked: string | undefined): InboxList {
  return asked === 'notes' ? 'notes' : 'entries'
}

export const NOTES_QUERY = { list: 'notes' } as const satisfies { list: InboxList }
