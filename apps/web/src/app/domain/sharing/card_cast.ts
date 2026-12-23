import { kinshipLabel, shownText, type KinshipLocale, type TreeGraph } from '@monkiroots/shared'
import type { ViewerPerspective } from '../tree/viewer_perspective'

/** How a card may call a person. Only for the dead does it hold a name. */
export type CardPerson =
  | { as: 'named'; name: string }
  /** An ancestor who is alive, by what they are to the viewer: "abuela". */
  | { as: 'relative'; kinship: Record<KinshipLocale, string> }

/**
 * What a card may say about people: the only way a name gets into one. A card
 * leaves the app, and the family cannot take it back.
 */
export interface CardCast {
  viewerIsLiving: boolean
  /** By id. Whoever cannot be called anything honest is missing. */
  people: ReadonlyMap<string, CardPerson>
}

export function cardCast(
  graph: TreeGraph,
  viewer: ViewerPerspective,
  personIds: readonly string[]
): CardCast {
  const people = new Map<string, CardPerson>()
  for (const id of personIds) {
    const row = graph.indexById.get(id)
    const person = row === undefined ? null : cardPerson(graph, viewer, row)
    if (person !== null) people.set(id, person)
  }
  const viewerRow = graph.indexById.get(viewer.viewerId)
  return {
    viewerIsLiving: viewerRow === undefined || graph.persons[viewerRow].living,
    people,
  }
}

/**
 * Of the living only an ancestor by blood has a word. For anybody else, such as
 * a wife or a cousin, the word would point at one person the reader knows.
 */
function cardPerson(
  { persons }: TreeGraph,
  viewer: ViewerPerspective,
  row: number
): CardPerson | null {
  const { displayName, gender, living } = persons[row]
  if (!living) {
    // Nothing invisible: an override of the direction would turn the sender's words around.
    const name = shownText(displayName)
    return name === '' ? null : { as: 'named', name }
  }
  const kinship = viewer.kinshipOf(row)
  if (kinship.kind !== 'ancestor') return null
  return {
    as: 'relative',
    kinship: { es: kinshipLabel(kinship, gender, 'es'), en: kinshipLabel(kinship, gender, 'en') },
  }
}
