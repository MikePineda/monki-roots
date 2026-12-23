import type { LifeEvent, TreeData } from '../domain/genealogy/tree_graph.ts'

/**
 * The tree as a snapshot of version 2 gives it back: the id of a place is its
 * position, and an event names no place the tree does not have.
 */
export function placesByPosition(tree: TreeData): TreeData {
  const positions = new Map(tree.places.map(({ id }, row) => [id, String(row)]))
  // A place may have the id '', so no place is not the same as that one.
  const positionOf = (placeId: string | null) =>
    placeId === null ? null : (positions.get(placeId) ?? null)
  const eventOf = (event: LifeEvent | null): LifeEvent | null =>
    event && { ...event, placeId: positionOf(event.placeId) }
  return {
    ...tree,
    persons: tree.persons.map((person) => ({
      ...person,
      birth: eventOf(person.birth),
      death: eventOf(person.death),
    })),
    couples: tree.couples.map((couple) => ({ ...couple, marriage: eventOf(couple.marriage) })),
    places: tree.places.map((place, row) => ({ ...place, id: String(row) })),
  }
}
