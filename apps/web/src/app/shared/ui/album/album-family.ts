import type { Face } from '../face/face'

/** A person of the album, or the place of somebody who is not in the tree (`face.missing`). */
export interface AlbumFace {
  face: Face
  /** Under the face: the given name, or the words for whoever has none to show. */
  name: string
  /** What they are to whoever looks ("tu papá"): the lines say it to the eye, this to the ear. */
  relation?: string
  /** A quiet second line, such as "No está en el árbol". */
  note?: string
  /** The page of the person. Nobody without a page is pressed. */
  link?: string | null
}

/** Two persons, or one place for both when neither is in the tree: they share its words. */
export type AlbumSide = readonly [AlbumFace, AlbumFace] | AlbumFace

export interface AlbumFamily {
  /** The parents of the father and those of the mother. */
  sides: readonly [AlbumSide, AlbumSide]
  parents: readonly [AlbumFace, AlbumFace]
  /** The foot of the album. Without a `name` the face says it all. */
  viewer: AlbumFace
  /**
   * The couple over a grandparent who is not in the tree, for a great-grandchild of theirs:
   * the side (0 or 1) has one place for both, and `child` says which of its two rings.
   */
  beyond?: { side: 0 | 1; child: 0 | 1; people: readonly [AlbumFace, AlbumFace] } | null
}
