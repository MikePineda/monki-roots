import { isDeviceOnly } from '../tree/device_only_person'

/** A place of the album, by its Ahnentafel position: 1 the viewer, 2 the father, 3 the mother… */
export interface AlbumPlace<P> {
  position: number
  /** `null` for somebody the tree does not have, whoever they are: the place stays. */
  person: P | null
}

/** The family as a pyramid: the viewer, the parents and the four grandparents. */
export interface FamilyAlbum<P> {
  viewer: AlbumPlace<P>
  /** The father, the mother. */
  parents: AlbumPlace<P>[]
  /** The two of the father, the two of the mother. */
  grandparents: AlbumPlace<P>[]
  /**
   * For the great-grandchild of somebody the tree has: that couple, over the grandparent in
   * between (`over`, their position), or the album would have nobody. `null` for anybody else.
   */
  beyond: { over: number; people: AlbumPlace<P>[] } | null
}

/** `fan` is an `AncestorFan` of three generations around the viewer. */
export function familyAlbum<P extends { id: string }>(fan: {
  person: ArrayLike<number>
  persons: readonly P[]
}): FamilyAlbum<P> {
  const recorded = (position: number): P | undefined => fan.persons[fan.person[position - 1] ?? -1]
  const place = (position: number): AlbumPlace<P> => {
    const person = recorded(position)
    return { position, person: person === undefined || isDeviceOnly(person.id) ? null : person }
  }
  const places = (...positions: number[]) => positions.map(place)
  const parentsOf = (position: number) => places(2 * position, 2 * position + 1)

  const between = [4, 5, 6, 7].find((position) => {
    const person = recorded(position)
    return person !== undefined && isDeviceOnly(person.id)
  })
  return {
    viewer: place(1),
    parents: places(2, 3),
    grandparents: places(4, 5, 6, 7),
    beyond: between === undefined ? null : { over: between, people: parentsOf(between) },
  }
}
