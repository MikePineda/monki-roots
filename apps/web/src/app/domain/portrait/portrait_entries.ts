import type { PortraitEntry, PortraitIndex } from '@monkiroots/shared'
import { isPortraitPersonId } from './portrait_person_id'

/** Digits of the hash of the image. */
const VERSION = /^[0-9a-f]+$/

/**
 * The entries of an answer of the server; `null` when it is no index. An entry that can
 * have no address is left out, and the others stand.
 */
export function readPortraitEntries(body: unknown): PortraitEntry[] | null {
  const portraits = (body as Partial<PortraitIndex> | null)?.portraits
  if (!Array.isArray(portraits) || !portraits.every(isEntry)) return null
  return portraits.filter(hasAddress)
}

/** Never false for what the server writes, and asked again of an index kept on the device. */
export function hasAddress({ personId, version }: PortraitEntry): boolean {
  return isPortraitPersonId(personId) && VERSION.test(version)
}

function isEntry(value: unknown): value is PortraitEntry {
  const entry = value as Partial<PortraitEntry> | null
  return (
    typeof entry?.personId === 'string' &&
    typeof entry.version === 'string' &&
    typeof entry.width === 'number' &&
    typeof entry.height === 'number'
  )
}
