import { dayText, isSameDay } from '../invitation/day_text'
import { timeText } from '../invitation/time_text'
import type { Language } from '../language'
import type { Phrase } from '../phrase'

/** When something arrived: "Hoy, 10:42", "Ayer, 19:15", "El 26 de diciembre". */
export function momentPhrase(moment: Date, now: Date, language: Language): Phrase {
  const time = timeText(moment, language)
  if (isSameDay(moment, now)) return { key: 'inbox.when.today', params: { time } }
  // By the calendar: a day has 23 or 25 hours twice a year.
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (isSameDay(moment, yesterday)) return { key: 'inbox.when.yesterday', params: { time } }
  return { key: 'inbox.when.day', params: { date: dayText(moment, now, language) } }
}
