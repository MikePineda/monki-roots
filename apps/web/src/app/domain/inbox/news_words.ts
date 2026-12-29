import type { Language } from '../language'
import { numberText } from '../number_text'
import type { Phrase } from '../phrase'
import { pluralKey } from '../plural_key'

/** More than these are not counted out: they would not fit where the count stands. */
const MOST_SHOWN = 99

/** How many new notes there are, as a number for a small pill and as words. */
export interface NewsWords {
  count: string
  phrase: Phrase
}

/** `null` when there is nothing new, or nobody counted yet: then nothing says so. */
export function newsWords(news: number | null, language: Language): NewsWords | null {
  if (news === null || news === 0) return null
  if (news > MOST_SHOWN) {
    const most = numberText(MOST_SHOWN, language)
    return { count: `${most}+`, phrase: { key: 'inbox.new.more', params: { count: most } } }
  }
  const count = numberText(news, language)
  return { count, phrase: { key: pluralKey('inbox.new', news, language), params: { count } } }
}
