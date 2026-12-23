import type { LivingPolicy } from '@monkiroots/shared'
import { mayShowPortrait } from '#domain/portrait_visibility'
import { TreeOperationError } from '#domain/tree_operation_error'

const CHOICES = { shown: true, hidden: false } as const

export type LivingPortraits = keyof typeof CHOICES

/** What the owner typed for the setting: whether the portraits of the living are shown. */
export function parseLivingPortraits(value: string): boolean {
  if (value === 'shown' || value === 'hidden') return CHOICES[value]
  throw new TreeOperationError(
    'E_INVALID_LIVING_PORTRAITS',
    `The portraits of the living are one of: ${Object.keys(CHOICES).join(', ')}`
  )
}

export interface LivingDecisions {
  livingPolicy: LivingPolicy
  livingPortraitsShown: boolean
  /** What the served snapshot was made with, `null` when there is none. */
  snapshotPolicy: LivingPolicy | null
}

/** What happens to the portraits of the living in the end: a policy can outweigh the setting. */
export function livingPortraitsNow(decisions: LivingDecisions): LivingPortraits {
  const { livingPolicy, livingPortraitsShown, snapshotPolicy } = decisions
  const conditions = {
    tree: livingPolicy,
    snapshot: snapshotPolicy ?? livingPolicy,
    livingPortraitsShown,
  }
  return mayShowPortrait(true, conditions) ? 'shown' : 'hidden'
}

/** For the owner, e.g. `name_only, portraits shown`. */
export function describeLiving(decisions: LivingDecisions): string {
  return `${decisions.livingPolicy}, portraits ${livingPortraitsNow(decisions)}`
}
