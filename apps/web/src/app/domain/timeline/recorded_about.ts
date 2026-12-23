import { parseGedcomxDate, type LifeEvent } from '@monkiroots/shared'
import { recordedYear } from '../tree/person_year'

/** How people write that they are not sure of a date, in Spanish and in English. */
const DOUBT =
  /(?<!\p{L})(?:abt|about|around|approx|aprox|ca?\.|ca|circa|cal|est|hacia|alrededor|bef|before|antes|aft|after|despu[eé]s|bet|between|entre)(?!\p{L})|~|\?/iu
/** "50 a. C." is an era, not a doubt. */
const ERA =
  /(?:antes|despu[eé]s) de (?:cristo|christ)|(?:before|after) christ|[abd]\. ?c\.|c\. ?e\.?/giu

/** Whether the year of an event is a guess of whoever recorded it: "about", or a range. */
export function recordedAbout(event: LifeEvent | null): boolean {
  if (event === null || recordedYear(event) === null) return false
  if (event.formal !== null) {
    const date = parseGedcomxDate(event.formal)
    if (date !== null) return date.approximate || date.range !== null
  }
  return DOUBT.test((event.original ?? '').slice(0, 100).replace(ERA, ''))
}
