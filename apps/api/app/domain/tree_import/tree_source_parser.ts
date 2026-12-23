import type { TreeData } from '@monkiroots/shared'
import type { DroppedFacts } from '#domain/tree_import/dropped_facts'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'

export type SourceFormat = 'gedcomx_json' | 'tree_pack'

export interface ParsedTreeSource {
  format: SourceFormat
  /** Unredacted and as the file tells it: cycles are still there. */
  tree: TreeData
  /** When the file says it was made. */
  exportedAt: string
  skipped: SkippedEntries
  /** Facts of kinds that are not stored. A tree pack does not say. */
  droppedFacts: DroppedFacts
  /** False when the file says that it does not have every ancestor. A tree pack never does. */
  isComplete: boolean
}

export interface ParseLimits {
  maxPersons: number
}

export const DEFAULT_PARSE_LIMITS: ParseLimits = { maxPersons: 1_000_000 }

/** Reads one kind of file. */
export interface TreeSourceParser {
  /** Whether the parsed JSON claims to be this kind of file. */
  accepts(document: unknown): boolean
  /** Throws `TreeOperationError` when the file does not keep that promise. */
  parse(document: unknown, limits?: ParseLimits): ParsedTreeSource
}
