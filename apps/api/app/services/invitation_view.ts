import { invitationState } from '@monkiroots/shared'
import type { InvitationView } from '@monkiroots/shared'
import type TreeInvitation from '#models/tree_invitation'

const moment = (epochMs: number) => new Date(epochMs).toISOString()

/**
 * What an answer says of an invitation, field by field: a new column of the table
 * leaves the server only when somebody writes it here. `now` is when the answer is made.
 */
export function invitationView(invitation: TreeInvitation, now: number): InvitationView {
  const { id, createdAt, expiresAt, usedCount, maxUses } = invitation
  const { lastUsedAt, withdrawnAt } = invitation
  return {
    id,
    createdAt: moment(createdAt),
    expiresAt: moment(expiresAt),
    usedCount,
    maxUses,
    lastUsedAt: lastUsedAt === null ? null : moment(lastUsedAt),
    withdrawnAt: withdrawnAt === null ? null : moment(withdrawnAt),
    state: invitationState(invitation, now),
  }
}
