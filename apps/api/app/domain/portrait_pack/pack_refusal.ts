import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * Why a pack was refused, by the position of the entry and the rule. Never by
 * its name, which is the id of a person.
 */
export function refusedEntry(number: number, rule: string): TreeOperationError {
  return refusedPack(`entry ${number}: ${rule}`)
}

export function refusedPack(rule: string): TreeOperationError {
  return new TreeOperationError(
    'E_INVALID_PORTRAIT_PACK',
    `The pack was refused and nothing changed: ${rule}`
  )
}
