import type { CycleWarning } from '@monkiroots/shared'
import type { SkippedEntryKind } from '#domain/tree_import/skipped_entries'

/** What an import left out or could not resolve. Stored with the import, never served. */
export type ImportWarning =
  | CycleWarning
  | { kind: 'skipped_entries'; entry: SkippedEntryKind; count: number }
  /** They name a person or a place the file does not have. */
  | { kind: 'dangling_references'; reference: 'parent' | 'couple' | 'place'; count: number }

/** Counts per kind of problem, e.g. `cycle_cut.back_edge`: safe to print. */
export function countWarnings(warnings: readonly ImportWarning[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const warning of warnings) {
    const [name, count] =
      warning.kind === 'cycle_cut'
        ? [warning.reason, 1]
        : [warning.kind === 'skipped_entries' ? warning.entry : warning.reference, warning.count]
    const key = `${warning.kind}.${name}`
    counts[key] = (counts[key] ?? 0) + count
  }
  return counts
}

/** Enough to look into a problem; a broken file can have one per person. */
const MAX_KEPT_PER_KIND = 1000

/** What is stored with an import: every problem counted, the first of each kind kept. */
export interface StoredWarnings {
  counts: Record<string, number>
  warnings: ImportWarning[]
}

export function warningsToStore(warnings: readonly ImportWarning[]): StoredWarnings {
  const kept = new Map<ImportWarning['kind'], number>()
  return {
    counts: countWarnings(warnings),
    warnings: warnings.filter(({ kind }) => {
      const count = (kept.get(kind) ?? 0) + 1
      kept.set(kind, count)
      return count <= MAX_KEPT_PER_KIND
    }),
  }
}
