/**
 * The addresses of the pages of a tree. Each has its name in Spanish, the default language,
 * and the English word leads there too. A page that is a mode of a destination lives under
 * it: `/t/:slug/mi-gente/abanico`. What a page was called before the five destinations
 * still leads to it (`old_address.ts`).
 */
export const PEOPLE_PATH = 'mi-gente'
export const PEOPLE_PATH_IN_ENGLISH = 'my-people'
export const PLACES_PATH = 'lugares'
export const PLACES_PATH_IN_ENGLISH = 'places'
export const TIME_PATH = 'tiempo'
export const TIME_PATH_IN_ENGLISH = 'time'
/** "Tú y este árbol": who looks, how the app looks, help and what is advanced. */
export const YOU_PATH = 'tu'
export const YOU_PATH_IN_ENGLISH = 'you'
/** The links into the tree that this device made, not to be taken for the page a link opens. */
export const INVITATIONS_PATH = `${YOU_PATH}/invitaciones`
export const INVITATIONS_PATH_IN_ENGLISH = `${YOU_PATH_IN_ENGLISH}/invitations`
/** What only whoever keeps the tree reads. For anybody else it is an address of no page. */
export const INBOX_PATH = `${YOU_PATH}/buzon`
export const INBOX_PATH_IN_ENGLISH = `${YOU_PATH_IN_ENGLISH}/inbox`

export const PERSON_PATH = 'persona'
export const PERSON_PATH_IN_ENGLISH = 'person'
export const SEARCH_PATH = 'buscar'
export const SEARCH_PATH_IN_ENGLISH = 'search'
/** The fan, around the viewer or, with an id behind it, around another person. */
export const FAN_PATH = `${PEOPLE_PATH}/abanico`
export const FAN_PATH_IN_ENGLISH = `${PEOPLE_PATH_IN_ENGLISH}/fan`
/** The classic family tree, in cards. Whoever is in focus is in the query. */
export const FAMILY_TREE_PATH = `${PEOPLE_PATH}/arbol`
export const FAMILY_TREE_PATH_IN_ENGLISH = `${PEOPLE_PATH_IN_ENGLISH}/tree`
/** Every known ancestor, as a star around the viewer. */
export const STAR_CHART_PATH = `${PEOPLE_PATH}/cielo`
export const STAR_CHART_PATH_IN_ENGLISH = `${PEOPLE_PATH_IN_ENGLISH}/sky`
/** The ancestors as rows, one generation after the other. */
export const PEOPLE_LIST_PATH = `${PEOPLE_PATH}/lista`
export const PEOPLE_LIST_PATH_IN_ENGLISH = `${PEOPLE_PATH_IN_ENGLISH}/list`
/** Where the ancestors were born. */
export const MAP_PATH = `${PLACES_PATH}/mapa`
export const MAP_PATH_IN_ENGLISH = `${PLACES_PATH_IN_ENGLISH}/map`
/** Back through the generations, one step at a time. */
export const JOURNEY_PATH = `${PLACES_PATH}/viaje`
export const JOURNEY_PATH_IN_ENGLISH = `${PLACES_PATH_IN_ENGLISH}/journey`
/** The countries of the ancestors as rows. */
export const COUNTRIES_PATH = `${PLACES_PATH}/paises`
export const COUNTRIES_PATH_IN_ENGLISH = `${PLACES_PATH_IN_ENGLISH}/countries`
/** Where each line of the tree ends. */
export const LINE_ENDS_PATH = `${TIME_PATH}/donde-se-corta`
export const LINE_ENDS_PATH_IN_ENGLISH = `${TIME_PATH_IN_ENGLISH}/line-ends`
/** The lives of the ancestors in time: who was alive in a year. */
export const TIMELINE_PATH = `${TIME_PATH}/quien-vivia`
export const TIMELINE_PATH_IN_ENGLISH = `${TIME_PATH_IN_ENGLISH}/who-lived`
/** The surnames of the viewer and of their ancestors. */
export const SURNAMES_PATH = 'apellidos'
export const SURNAMES_PATH_IN_ENGLISH = 'surnames'
/** How far back each surname goes, from father to father. */
export const SURNAME_REACH_PATH = `${SURNAMES_PATH}/hasta-donde-llegan`
export const SURNAME_REACH_PATH_IN_ENGLISH = `${SURNAMES_PATH_IN_ENGLISH}/how-far-back`
/** Every surname of the ancestors, the most common first. */
export const COMMON_SURNAMES_PATH = `${SURNAMES_PATH}/mas-comunes`
export const COMMON_SURNAMES_PATH_IN_ENGLISH = `${SURNAMES_PATH_IN_ENGLISH}/most-common`
/** How many there are in each generation. */
export const SURNAME_GENERATIONS_PATH = `${SURNAMES_PATH}/por-generacion`
export const SURNAME_GENERATIONS_PATH_IN_ENGLISH = `${SURNAMES_PATH_IN_ENGLISH}/by-generation`
export const FACTS_PATH = 'datos'
export const FACTS_PATH_IN_ENGLISH = 'facts'
export const WHO_PATH = 'quien-soy'
export const WHO_PATH_IN_ENGLISH = 'who-am-i'

/** `/t/:slug`, the first page of a tree. */
export function treePath(slug: string): string {
  return `/t/${encodeURIComponent(slug)}`
}

export function fanPath(slug: string, centreId?: string): string {
  const path = `${treePath(slug)}/${FAN_PATH}`
  return centreId === undefined ? path : `${path}/${encodeURIComponent(centreId)}`
}

export function familyTreePath(slug: string): string {
  return `${treePath(slug)}/${FAMILY_TREE_PATH}`
}
