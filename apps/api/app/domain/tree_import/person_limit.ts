import { TreeOperationError } from '#domain/tree_operation_error'
import type { ParseLimits } from '#domain/tree_import/tree_source_parser'

export function assertPersonLimit(count: number, { maxPersons }: ParseLimits): void {
  if (count > maxPersons) {
    throw new TreeOperationError(
      'E_TOO_MANY_PERSONS',
      `The file has ${count} persons and the limit is ${maxPersons}`
    )
  }
}
