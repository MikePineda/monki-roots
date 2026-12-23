import type { BaseCommand } from '@adonisjs/core/ace'
import { requireStrongPassphrase } from '#domain/passphrase'
import { TreeOperationError } from '#domain/tree_operation_error'
import env from '#start/env'

export const PASSPHRASE_QUESTION = 'Passphrase of the tree (12 characters or more)'
export const CONFIRMATION_QUESTION = 'The same passphrase again'

/** Reads `TREE_PASSPHRASE`, for scripts, or asks twice without showing it. */
export async function askPassphrase({ prompt }: BaseCommand): Promise<string> {
  const given = env.get('TREE_PASSPHRASE')?.release()
  if (given !== undefined) return requireStrongPassphrase(given)

  const typed = requireStrongPassphrase(await prompt.secure(PASSPHRASE_QUESTION))
  const again = requireStrongPassphrase(await prompt.secure(CONFIRMATION_QUESTION))
  if (typed !== again) {
    throw new TreeOperationError('E_PASSPHRASE_MISMATCH', 'The two passphrases are different')
  }
  return typed
}
