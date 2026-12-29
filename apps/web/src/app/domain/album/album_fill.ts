import type { FamilyAlbum } from './family_album'

/**
 * How much of an album the tree has: all six of the parents and grandparents, some of them (or
 * only the couple beyond), or nobody over the viewer.
 */
export type AlbumFill = 'whole' | 'some' | 'nobody'

export function albumFill({ parents, grandparents, beyond }: FamilyAlbum<unknown>): AlbumFill {
  const places = [...parents, ...grandparents]
  if (places.every(({ person }) => person !== null)) return 'whole'
  return [...places, ...(beyond?.people ?? [])].some(({ person }) => person !== null)
    ? 'some'
    : 'nobody'
}
