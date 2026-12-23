import { API_V1_PREFIX, type PortraitEntry } from '@monkiroots/shared'
import { hasAddress } from './portrait_entries'

/** The portrait of one person: its address, and its own size in pixels. */
export interface PortraitImage {
  src: string
  width: number
  height: number
}

/**
 * Who has a portrait and where it is, by the id of the person. Somebody who is not in
 * the index is not here either, and no other place of the app makes these addresses.
 * With its version an image is cached for good. It never throws, whatever the index holds.
 */
export function portraitImages(
  slug: string,
  entries: readonly PortraitEntry[]
): ReadonlyMap<string, PortraitImage> {
  const folder = `${API_V1_PREFIX}/trees/${encodeURIComponent(slug)}/portraits`
  return new Map(
    entries.filter(hasAddress).map(({ personId, version, width, height }) => [
      personId,
      {
        src: `${folder}/${encodeURIComponent(personId)}?v=${encodeURIComponent(version)}`,
        width,
        height,
      },
    ])
  )
}
