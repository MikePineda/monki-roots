import type { EstimatedYear } from '@monkiroots/shared'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import { yearText } from '../year_text'

export interface Lifespan {
  birth: EstimatedYear | null
  death: EstimatedYear | null
  /** The best known year, or an estimate from the descendants. */
  year: EstimatedYear | null
}

/** "1929–2004", "n. 1958", "c. 1650" or "sin fechas": never a blank. */
export function lifespanPhrase({ birth, death, year }: Lifespan, language: Language): Phrase {
  const text = (value: EstimatedYear) => yearText(value, language)
  if (birth && death) {
    return { key: 'thread.lifespan', params: { birth: text(birth), death: text(death) } }
  }
  if (birth) return { key: 'thread.born', params: { year: text(birth) } }
  if (death) return { key: 'thread.died', params: { year: text(death) } }
  if (year) return { key: 'thread.around', params: { year: text(year) } }
  return { key: 'thread.undated', params: {} }
}
