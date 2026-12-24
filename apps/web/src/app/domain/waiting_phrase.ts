import type { Language } from './language'
import { numberText } from './number_text'
import type { Phrase } from './phrase'
import { pluralKey } from './plural_key'

/** From here on a wait reads better in minutes. */
const LONGEST_WAIT_IN_SECONDS = 90

/** How long to wait: `unlock.wait` gives `unlock.waitSeconds.one` or `unlock.waitMinutes.other`. */
export function waitingPhrase(key: string, seconds: number, language: Language): Phrase {
  const inMinutes = seconds > LONGEST_WAIT_IN_SECONDS
  const count = inMinutes ? Math.ceil(seconds / 60) : seconds
  return {
    key: pluralKey(`${key}${inMinutes ? 'Minutes' : 'Seconds'}`, count, language),
    params: { count: numberText(count, language) },
  }
}
