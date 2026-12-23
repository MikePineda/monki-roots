import { writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import type { TreeStats } from '@monkiroots/shared'
import { buildImport } from '#domain/tree_import/build_import'
import { countWarnings } from '#domain/tree_import/import_warning'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import type { PersonDetailReport } from '#domain/tree_import/person_detail_report'
import type { PlaceReport } from '#domain/tree_import/place_report'
import { encodeTreePack } from '#domain/tree_import/tree_pack'
import { TreeOperationError } from '#domain/tree_operation_error'
import { TreeSourceFile } from '#services/tree_source_file'

export interface PackReport {
  personCount: number
  stats: TreeStats
  details: PersonDetailReport
  places: PlaceReport
  isComplete: boolean
  warningCounts: Record<string, number>
  bytes: number
}

const compress = promisify(gzip)

/**
 * Turns an export document into an unredacted tree pack. Needs no database.
 * The pack keeps the cycles, so importing it reports what a direct import does,
 * and carries the date of the export: the same export gives the same bytes.
 */
export async function writeTreePack(input: string, output: string): Promise<PackReport> {
  // The repository ignores this extension, so a pack is never committed by accident.
  if (!output.endsWith('.tree.json.gz')) {
    throw new TreeOperationError('E_INVALID_OUTPUT_FILE', 'The output file ends in .tree.json.gz')
  }
  const file = await TreeSourceFile.read(input)
  const source = parseTreeSource(await file.json())
  const { tree } = source
  const { stats, warnings, details, places } = buildImport(tree, {
    treeName: tree.name,
    rootPersonId: tree.rootPersonId,
    skipped: source.skipped,
    droppedFacts: source.droppedFacts,
  })
  const bytes = await compress(JSON.stringify(encodeTreePack(tree, source.exportedAt)), {
    level: 9,
  })
  try {
    // Private data: readable by the owner alone, and never over another file.
    await writeFile(output, bytes, { flag: 'wx', mode: 0o600 })
  } catch {
    throw new TreeOperationError(
      'E_INVALID_OUTPUT_FILE',
      'The output file cannot be written, or exists already'
    )
  }
  return {
    personCount: tree.persons.length,
    stats,
    details,
    places,
    isComplete: source.isComplete,
    warningCounts: countWarnings(warnings),
    bytes: bytes.length,
  }
}
