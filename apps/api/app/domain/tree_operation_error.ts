export type TreeOperationErrorCode =
  | 'E_INVALID_SLUG'
  | 'E_INVALID_TREE_NAME'
  | 'E_INVALID_RENAME_OPTIONS'
  | 'E_INVALID_ROOT'
  | 'E_INVALID_LIVING_POLICY'
  | 'E_INVALID_LIVING_PORTRAITS'
  | 'E_INVALID_LEGEND_CUTOFF'
  | 'E_INVALID_ASSISTANTS'
  | 'E_UNKNOWN_CONNECTION'
  | 'E_UNKNOWN_INVITATION'
  | 'E_UNKNOWN_VISITOR'
  | 'E_UNKNOWN_FEEDBACK'
  | 'E_INVALID_POLICY_OPTIONS'
  | 'E_PASSPHRASE_TOO_SHORT'
  | 'E_PASSPHRASE_TOO_LONG'
  | 'E_PASSPHRASE_MISMATCH'
  | 'E_TREE_EXISTS'
  | 'E_UNKNOWN_TREE'
  | 'E_TREE_CHANGED'
  | 'E_NO_PREVIOUS_SNAPSHOT'
  | 'E_STRICTER_SNAPSHOT_SERVED'
  | 'E_OUTDATED_IMPORT'
  | 'E_UNREADABLE_FILE'
  | 'E_FILE_TOO_LARGE'
  | 'E_NOT_JSON'
  | 'E_UNKNOWN_DOCUMENT'
  | 'E_UNSUPPORTED_DOCUMENT_VERSION'
  | 'E_INVALID_TREE_PACK'
  | 'E_UNREADABLE_SNAPSHOT'
  | 'E_OUTDATED_PACK'
  | 'E_TOO_MANY_PERSONS'
  | 'E_TREE_TOO_DEEP'
  | 'E_TOO_MANY_CYCLES'
  | 'E_DUPLICATE_PERSON'
  | 'E_ROOT_NOT_FOUND'
  | 'E_INVALID_OUTPUT_FILE'
  | 'E_INVALID_BACKUP_FOLDER'
  | 'E_NOT_ENOUGH_SPACE'
  | 'E_NO_DATABASE'
  | 'E_DAMAGED_DATABASE'
  | 'E_DAMAGED_SNAPSHOT'
  | 'E_INVALID_PORTRAIT_PACK'
  | 'E_INVALID_PORTRAIT_OPTIONS'
  | 'E_INVALID_PORTRAIT_FOLDER'
  | 'E_NOTHING_IMPORTED'
  | 'E_INVALID_PLACE_CORRECTIONS'
  | 'E_INVALID_PLACES_OPTIONS'

/**
 * Something the owner can fix. Its message is printed as it is, so it never
 * carries anything read from a tree.
 */
export class TreeOperationError extends Error {
  readonly code: TreeOperationErrorCode

  constructor(code: TreeOperationErrorCode, message: string) {
    super(message)
    this.name = 'TreeOperationError'
    this.code = code
  }
}
