import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { waitingPhrase } from '../waiting_phrase'
import type { Refusal } from './refusal'

/**
 * Why a note was not sent and what to do now. Each says that the text is still there. A lost
 * answer is no proof that the note did not arrive (`mayHaveArrived`): only one that was sent
 * without a connection is known to be here still.
 */
export function refusedNotePhrase(
  refusal: Refusal,
  language: Language,
  mayHaveArrived: boolean
): Phrase {
  switch (refusal.kind) {
    case 'tooMany':
      return waitingPhrase('note.refused.tooMany', refusal.retryAfterSeconds, language)
    case 'offline':
      return { key: `note.refused.${mayHaveArrived ? 'noAnswer' : 'offline'}`, params: {} }
    case 'full':
    case 'invalid':
      return { key: `note.refused.${refusal.kind}`, params: {} }
    default:
      return { key: 'note.refused.failed', params: {} }
  }
}
