import {
  foldText,
  kinshipLabel,
  type Kinship,
  type KinshipLocale,
  type Person,
  type TreeGraph,
} from '@monkiroots/shared'
import type { ViewerPerspective } from '../tree/viewer_perspective'

/** How a card may call a person. Only for the dead does it hold a name. */
export type CardPerson =
  | { as: 'named'; name: string }
  /** Somebody living, by what they are to the viewer: "abuela". */
  | { as: 'relative'; kinship: Record<KinshipLocale, string> }
  | { as: 'viewer' }

/**
 * What a card may say about people: the only way a name gets into one. A card
 * leaves the app, and the family cannot take it back.
 */
export interface CardCast {
  /** `null` when it could hold the name of somebody living, or an address. */
  treeName: string | null
  viewerIsLiving: boolean
  /** By id. Whoever cannot be called anything honest is missing. */
  people: ReadonlyMap<string, CardPerson>
}

export function cardCast(
  graph: TreeGraph,
  viewer: ViewerPerspective,
  treeName: string,
  personIds: readonly string[]
): CardCast {
  const people = new Map<string, CardPerson>()
  for (const id of personIds) {
    const row = graph.indexById.get(id)
    const person = row === undefined ? null : cardPerson(graph.persons[row], viewer.kinshipOf(row))
    if (person !== null) people.set(id, person)
  }
  const viewerRow = graph.indexById.get(viewer.viewerId)
  return {
    treeName: shareableTreeName(treeName, graph.persons),
    viewerIsLiving: viewerRow === undefined || graph.persons[viewerRow].living,
    people,
  }
}

/** Relationships by blood. The others would call somebody a wife or a husband, which the tree does not know. */
const BY_BLOOD: ReadonlySet<Kinship['kind']> = new Set<Kinship['kind']>([
  'ancestor',
  'descendant',
  'sibling',
  'ancestorSibling',
  'cousinOrOther',
])

function cardPerson({ displayName, gender, living }: Person, kinship: Kinship): CardPerson | null {
  if (!living) {
    const name = displayName.trim()
    return name === '' ? null : { as: 'named', name }
  }
  if (kinship.kind === 'self') return { as: 'viewer' }
  if (!BY_BLOOD.has(kinship.kind)) return null
  return {
    as: 'relative',
    kinship: { es: kinshipLabel(kinship, gender, 'es'), en: kinshipLabel(kinship, gender, 'en') },
  }
}

const ADDRESS = /:\/\/|[\p{L}\p{N}-]{2,}\.\p{L}{2,}/u

/**
 * The owner writes the name of the tree, and "The tree of Zelpha" names Zelpha.
 * A surname alone names a family, so it may stay. A living person without a name
 * is one the server hides: nobody can tell whether this is it.
 */
function shareableTreeName(treeName: string, persons: readonly Person[]): string | null {
  const name = treeName.trim()
  if (name === '' || ADDRESS.test(name)) return null
  const words = new Set(wordsOf(name))
  for (const { living, givenName, displayName, surname } of persons) {
    if (!living) continue
    const surnames = new Set(wordsOf(surname))
    const own = wordsOf(givenName.trim() || displayName).filter(
      (word) => givenName.trim() !== '' || !surnames.has(word)
    )
    if (own.length === 0 || own.some((word) => word.length > 2 && words.has(word))) return null
  }
  return name
}

function wordsOf(text: string): string[] {
  return foldText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
}
