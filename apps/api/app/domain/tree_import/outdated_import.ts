import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * What an older parser stored may hold what a later one learned to leave out,
 * so nothing new is published from it.
 */
export function isOutdatedImport(parserVersion: number): boolean {
  return parserVersion < PARSER_VERSION
}

export function requireCurrentImport(parserVersion: number): void {
  if (isOutdatedImport(parserVersion)) {
    throw new TreeOperationError(
      'E_OUTDATED_IMPORT',
      'An older version of the app read this import. Import the export again, not a pack made before the upgrade'
    )
  }
}
