import type { Language } from '../language'
import { LOCALES } from '../number_text'

/** "19:05", "7:05 PM": an hour on the clock of this device. */
export function timeText(moment: Date, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...{ hour: 'numeric', minute: '2-digit' },
    ...(language === 'es' && { hourCycle: 'h23' }),
  }).format(moment)
}
