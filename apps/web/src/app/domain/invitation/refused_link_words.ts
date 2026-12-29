import type { Language } from '../language'
import { numberText } from '../number_text'
import type { Phrase } from '../phrase'
import { pluralKey } from '../plural_key'
import type { Refusal } from '../visitor/refusal'
import { waitingPhrase } from '../waiting_phrase'

const HOUR_IN_SECONDS = 60 * 60
/** From here on a wait reads better in hours: the links of a day are counted for a day. */
const LONGEST_WAIT_IN_MINUTES_SECONDS = 2 * HOUR_IN_SECONDS

/** Why no link was made and what to do now. */
export interface RefusedLinkWords {
  phrase: Phrase
  /** `again`: another try may work now. `list`: there is a link to withdraw. `null`: wait. */
  next: 'again' | 'list' | null
}

/**
 * The words for each thing the server or the network says instead of a link. The tree has
 * one count for the links of whoever keeps it and another for everybody else's, so what
 * makes room depends on `isKeeper`; the words never say that somebody is not the keeper.
 */
export function refusedLinkWords(
  refusal: Refusal,
  isKeeper: boolean,
  language: Language
): RefusedLinkWords {
  const said = (key: string) => ({ key: `inviting.refused.${key}`, params: {} })
  switch (refusal.kind) {
    case 'offline':
      return { phrase: said('offline'), next: 'again' }
    case 'tooMany':
      return { phrase: waitPhrase(refusal.retryAfterSeconds, language), next: null }
    case 'full':
      return { phrase: said(isKeeper ? 'full' : 'fullOfTheFamily'), next: 'list' }
    default:
      return { phrase: said('failed'), next: 'again' }
  }
}

function waitPhrase(seconds: number, language: Language): Phrase {
  const key = 'inviting.refused.tooMany'
  if (seconds <= LONGEST_WAIT_IN_MINUTES_SECONDS) return waitingPhrase(key, seconds, language)
  const hours = Math.ceil(seconds / HOUR_IN_SECONDS)
  return {
    key: pluralKey(`${key}Hours`, hours, language),
    params: { count: numberText(hours, language) },
  }
}
