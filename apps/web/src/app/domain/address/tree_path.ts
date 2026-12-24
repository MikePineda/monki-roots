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
export const FACTS_PATH = 'datos'
export const FACTS_PATH_IN_ENGLISH = 'facts'
/** Where each line of the tree ends. */
export const LINE_ENDS_PATH = 'donde-se-corta'
export const LINE_ENDS_PATH_IN_ENGLISH = 'line-ends'
/** The lives of the ancestors in time. */
export const TIMELINE_PATH = 'linea-del-tiempo'
export const TIMELINE_PATH_IN_ENGLISH = 'timeline'
/** Where the ancestors were born. */
export const MAP_PATH = 'mapa'
export const MAP_PATH_IN_ENGLISH = 'map'
/** The surnames of the viewer and of their ancestors. */
export const SURNAMES_PATH = 'apellidos'
export const SURNAMES_PATH_IN_ENGLISH = 'surnames'
/** Every known ancestor, as a star around the viewer. */
export const STAR_CHART_PATH = 'carta-celeste'
export const STAR_CHART_PATH_IN_ENGLISH = 'star-chart'
/** Back through the generations, one step at a time. */
export const JOURNEY_PATH = 'viaje'
export const JOURNEY_PATH_IN_ENGLISH = 'journey'
/** The classic family tree, in cards. Whoever is in focus is in the query. */
export const FAMILY_TREE_PATH = 'arbol'
export const FAMILY_TREE_PATH_IN_ENGLISH = 'tree'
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

export function familyTreePath(slug: string): string {
  return `${treePath(slug)}/${FAMILY_TREE_PATH}`
}
