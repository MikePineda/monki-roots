import { centuryStep, centuryText, type CenturyStep } from '../century'
import type { HistoryEvent } from '../history/history_event'
import { lineEvents } from '../history/line_events'
import { regionOfPlace } from '../history/region_of_place'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import type { AncestorLineView } from '../tree/ancestor_line_view'
import { isDeviceOnly } from '../tree/device_only_person'
import { namePlaceholderKey } from '../tree/name_placeholder'
import type { WrittenPlace } from '../tree/written_place'
import { yearText } from '../year_text'
import { centuryRuler } from './century_ruler'
import { lifespanPhrase } from './lifespan_phrase'

/** What happened between a person and the one before, drawn as part of the row of that one. */
export interface ThreadEvent {
  year: string
  title: string
  century: CenturyStep | null
  legendary: boolean
}

/** One person of the thread, ready to be shown. */
export interface ThreadRow {
  /** For whoever turns a row into a link to the person. */
  personId: string
  /** Empty when the server hides it, or nobody wrote one. */
  name: string
  /** The key of what stands in the place of an empty name. */
  placeholder: string
  living: boolean
  /** `null` for whoever exists on a device only: the tree has no dates of them to miss. */
  years: Phrase | null
  birthPlace: WrittenPlace | null
  /** 0 is the viewer. */
  generation: number
  kinship: string
  century: CenturyStep | null
  /** Name of the century, where the line enters it. */
  mark: string | null
  stretch: 'begins' | 'through' | 'ends'
  /** On the far side of the legendary line. */
  legendary: boolean
  /** The first one there: the separator goes right above. */
  opensLegend: boolean
  event: ThreadEvent | null
}

/** From the viewer to the oldest ancestor of the line. */
export function threadRows(
  { persons, legendStartsAt }: AncestorLineView,
  history: readonly HistoryEvent[],
  language: Language
): ThreadRow[] {
  const ruler = centuryRuler(persons.map(({ year }) => year?.year ?? null))
  const events = lineEvents(
    persons.map(({ year, birthCountry, birthPlace }) => ({
      year: year?.year ?? null,
      region: regionOfPlace(birthCountry, believedName(birthPlace)),
    })),
    history
  )
  const stepAt = (row: number) => {
    const century = ruler[row].century
    return century === null ? null : centuryStep(century)
  }
  const isLegendary = (row: number) => legendStartsAt !== null && row >= legendStartsAt

  return persons.map((person, row) => {
    const { century, starts } = ruler[row]
    const event = events[row]
    return {
      personId: person.id,
      name: person.name.trim(),
      placeholder: namePlaceholderKey(person),
      living: person.living,
      years: isDeviceOnly(person.id) ? null : lifespanPhrase(person, language),
      birthPlace: person.birthPlace,
      generation: row,
      kinship: person.kinship[language],
      // The ruler reaches everybody, and its shade would date the living.
      century: person.living ? null : stepAt(row),
      mark: starts && century !== null ? centuryText(century, language) : null,
      stretch: row === 0 ? 'begins' : row === persons.length - 1 ? 'ends' : 'through',
      legendary: isLegendary(row),
      opensLegend: row === legendStartsAt,
      event: event && {
        year: yearText({ year: event.year, isEstimate: false }, language),
        title: event.title,
        century: stepAt(row - 1),
        legendary: isLegendary(row - 1),
      },
    }
  })
}

/** The name of a doubtful or corrected place may end in the land where it was not. */
function believedName(place: WrittenPlace | null): string | null {
  if (place === null || place.doubtful || place.locatedIn !== undefined) return null
  return place.name
}
