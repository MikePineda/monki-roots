import type { PortraitEntry, PortraitIndex } from '@monkiroots/shared'

/** The entries of an answer of the server; `null` when it is no index. */
export function readPortraitEntries(body: unknown): PortraitEntry[] | null {
  const portraits = (body as Partial<PortraitIndex> | null)?.portraits
  return Array.isArray(portraits) && portraits.every(isEntry) ? portraits : null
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
