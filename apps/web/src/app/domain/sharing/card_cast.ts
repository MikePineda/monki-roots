import { shownText, type TreeGraph } from '@monkiroots/shared'

/**
 * Whom a card may name: the only way a name gets into one. A card leaves the app, and the
 * family cannot take it back. Whoever is alive is missing, and nothing else stands for
 * them: "my father" where a dead one has a name would say that he is alive.
 */
export interface CardCast {
  viewerIsLiving: boolean
  /** Of the dead, by id. */
  names: ReadonlyMap<string, string>
}

export function cardCast(
  graph: TreeGraph,
  viewerId: string,
  personIds: readonly string[]
): CardCast {
  const names = new Map<string, string>()
  for (const id of personIds) {
    const name = nameOnCard(graph, id)
    if (name !== null) names.set(id, name)
  }
  const viewerRow = graph.indexById.get(viewerId)
  return { viewerIsLiving: viewerRow === undefined || graph.persons[viewerRow].living, names }
}

/** `null` for the living, and for whoever has no name or is not in the tree. */
export function nameOnCard({ persons, indexById }: TreeGraph, personId: string): string | null {
  const row = indexById.get(personId)
  if (row === undefined || persons[row].living) return null
  // Nothing invisible: an override of the direction would turn the sender's words around.
  return shownText(persons[row].displayName) || null
}
