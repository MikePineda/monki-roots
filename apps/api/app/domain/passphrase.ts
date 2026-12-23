import { TreeOperationError } from '#domain/tree_operation_error'

export const MIN_PASSPHRASE_LENGTH = 12
/** Long enough for any sentence, short enough to hash at no risk. */
export const MAX_PASSPHRASE_LENGTH = 256

/** One form for text that keyboards may compose in different ways (`é` as one or two characters). */
export function normalizePassphrase(passphrase: string): string {
  return passphrase.normalize('NFC')
}

/** The normalized passphrase, when it is fit to protect a tree. */
export function requireStrongPassphrase(passphrase: string): string {
  const normalized = normalizePassphrase(passphrase)
  const { length } = [...normalized.trim()]
  if (length < MIN_PASSPHRASE_LENGTH) {
    throw new TreeOperationError(
      'E_PASSPHRASE_TOO_SHORT',
      `The passphrase needs at least ${MIN_PASSPHRASE_LENGTH} characters`
    )
  }
  if (normalized.length > MAX_PASSPHRASE_LENGTH) {
    throw new TreeOperationError(
      'E_PASSPHRASE_TOO_LONG',
      `The passphrase has at most ${MAX_PASSPHRASE_LENGTH} characters`
    )
  }
  return normalized
}
