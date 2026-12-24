import { isWrittenInDoubt, parseGedcomxDate, type LifeEvent } from '@monkiroots/shared'
import { recordedYear } from '../tree/person_year'

/** Whether the year of an event is a guess of whoever recorded it: "about", or a range. */
export function recordedAbout(event: LifeEvent | null): boolean {
  if (event === null || recordedYear(event) === null) return false
  if (event.formal !== null) {
    const date = parseGedcomxDate(event.formal)
    if (date !== null) return date.approximate || date.range !== null
  }
  return isWrittenInDoubt(event.original ?? '')
}
