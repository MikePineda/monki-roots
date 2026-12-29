import { FEEDBACK_TEXT_MAX, plainText, type FeedbackNote } from '@monkiroots/shared'

/**
 * A note before it leaves: `ready` with its text as the server would keep it, `empty`
 * when there is nothing to see in it, `tooLong` when it has more than the server takes.
 */
export type NoteToSend =
  { kind: 'ready'; note: FeedbackNote } | { kind: 'empty' } | { kind: 'tooLong' }

/**
 * What the server would make of a note, by its own rule (`plainText`), so that nothing
 * is sent only to be refused: the text with its lines, without the spaces around them
 * and without any character that nobody sees.
 */
export function noteToSend(note: FeedbackNote): NoteToSend {
  const text = plainText(note.text, FEEDBACK_TEXT_MAX, true)
  if (text === null) return { kind: 'tooLong' }
  return text === '' ? { kind: 'empty' } : { kind: 'ready', note: { ...note, text } }
}
