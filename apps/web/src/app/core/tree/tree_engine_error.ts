/** What can go wrong while a tree is loaded or asked. The codes of the shared core keep their name. */
export const TREE_ENGINE_ERROR_CODES = [
  'E_UNKNOWN_PERSON',
  'E_DUPLICATE_PERSON',
  /** A snapshot in a format newer than this build. */
  'E_UNSUPPORTED_SNAPSHOT_VERSION',
  'E_DAMAGED_SNAPSHOT',
  'E_UNSUPPORTED_PROTOCOL_VERSION',
  'E_INVALID_REQUEST',
  'E_UNKNOWN_QUERY',
  'E_NO_TREE',
  'E_WORKER_FAILED',
  'E_ENGINE_CLOSED',
  'E_INTERNAL',
] as const

export type TreeEngineErrorCode = (typeof TREE_ENGINE_ERROR_CODES)[number]

/** Carries a code and nothing of the tree, so it is safe to log. */
export class TreeEngineError extends Error {
  constructor(readonly code: TreeEngineErrorCode) {
    super(`The tree engine answered ${code}`)
    this.name = 'TreeEngineError'
  }
}

export function treeEngineErrorCode(error: unknown): TreeEngineErrorCode {
  const code = (error as { code?: unknown } | null | undefined)?.code
  return TREE_ENGINE_ERROR_CODES.find((known) => known === code) ?? 'E_INTERNAL'
}
