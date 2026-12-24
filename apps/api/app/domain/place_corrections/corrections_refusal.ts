import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * Why a file of corrections was refused, by the position of the entry, from 1, and the
 * rule. Never by its text: a place tells where a family is from.
 */
export function refusedCorrection(number: number, rule: string): TreeOperationError {
  return refusedCorrections(`correction ${number}: ${rule}`)
}

export function refusedCorrections(rule: string): TreeOperationError {
  return new TreeOperationError(
    'E_INVALID_PLACE_CORRECTIONS',
    `The file was refused and nothing changed: ${rule}`
  )
}
