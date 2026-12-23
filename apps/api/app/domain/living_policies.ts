import type { LivingPolicy } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'

/** From the one that shows least to the one that shows most. */
export const LIVING_POLICIES = ['hidden', 'name_only', 'full'] as const satisfies LivingPolicy[]

export function parseLivingPolicy(value: string): LivingPolicy {
  const policy = LIVING_POLICIES.find((known) => known === value)
  if (policy === undefined) {
    throw new TreeOperationError(
      'E_INVALID_LIVING_POLICY',
      `The living policy is one of: ${LIVING_POLICIES.join(', ')}`
    )
  }
  return policy
}

/** The policies that show no more about living persons than `policy` does. */
export function policiesUpTo(policy: LivingPolicy): LivingPolicy[] {
  return LIVING_POLICIES.slice(0, LIVING_POLICIES.indexOf(policy) + 1)
}
