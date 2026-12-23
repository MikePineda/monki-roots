export type SkippedEntryKind = 'person' | 'fact' | 'parents' | 'couple' | 'place'

/** How many malformed entries of each kind an import left out. */
export type SkippedEntries = Partial<Record<SkippedEntryKind, number>>

export function countSkipped(skipped: SkippedEntries, kind: SkippedEntryKind): void {
  skipped[kind] = (skipped[kind] ?? 0) + 1
}
