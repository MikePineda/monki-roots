/**
 * The addresses of the pages of a tree. Each has its name in Spanish, the
 * default language, and the English word leads there too.
 */
export const PERSON_PATH = 'persona'
export const PERSON_PATH_IN_ENGLISH = 'person'
export const SEARCH_PATH = 'buscar'
export const SEARCH_PATH_IN_ENGLISH = 'search'
/** The fan, around the viewer or, with an id behind it, around another person. */
export const FAN_PATH = 'abanico'
export const FAN_PATH_IN_ENGLISH = 'fan'
export const WHO_PATH = 'quien-soy'
export const WHO_PATH_IN_ENGLISH = 'who-am-i'

/** `/t/:slug`, the first page of a tree. */
export function treePath(slug: string): string {
  return `/t/${encodeURIComponent(slug)}`
}

export function personPath(slug: string, personId: string): string {
  return `${treePath(slug)}/${PERSON_PATH}/${encodeURIComponent(personId)}`
}

export function fanPath(slug: string, centreId?: string): string {
  const path = `${treePath(slug)}/${FAN_PATH}`
  return centreId === undefined ? path : `${path}/${encodeURIComponent(centreId)}`
}
