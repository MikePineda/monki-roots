import type { DescendantViewer } from '../app/domain/tree/descendant_viewer'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../app/domain/tree/device_only_person'
import { rememberedDescendant } from '../app/domain/tree/remembered_viewer'

/** A text as somebody would read it: without what an address, a markup or a JSON text adds. */
function plain(text: string): string {
  let read = text.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('\\"', '"')
  // An id inside a `returnTo` is encoded twice, and once more inside an attribute.
  for (let round = 0; round < 3; round++) {
    read = read.replace(/(?:%[0-9a-f]{2})+/gi, (encoded) => {
      try {
        return decodeURIComponent(encoded)
      } catch {
        return encoded
      }
    })
  }
  return read
}

/**
 * What a text has of the ids of a device or of what it remembers of its viewer, however
 * it was written: as it is, in an address, in the markup of a page or inside a JSON text.
 * Made from the values themselves, so it follows their format and cannot go stale.
 */
export function leftOfTheDevice(text: string, viewer: DescendantViewer): string[] {
  const remembered = rememberedDescendant(viewer).trim()
  const kept = [
    ...[DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)].map((id) => id.trim()),
    remembered,
    // The start of what is remembered, for a text that has a part of it.
    remembered.slice(0, remembered.indexOf('[') + 1),
  ]
  const read = plain(text)
  return [...new Set(kept)].filter((form) => form.length > 0 && read.includes(form))
}
