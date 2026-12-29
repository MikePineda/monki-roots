/** What decides whether an invitation still works. Moments are epoch milliseconds. */
export interface InvitationStanding {
  expiresAt: number
  usedCount: number
  maxUses: number
  /** `null` until somebody takes it back. */
  withdrawnAt: number | null
}

/**
 * `open` lets somebody in. `expired` and `used_up` let nobody else in and leave alone
 * who came in already. `withdrawn` also takes their access away. An invitation that is
 * several of these is called by the one that takes most: withdrawn, then expired.
 */
export type InvitationState = 'open' | 'expired' | 'used_up' | 'withdrawn'

/** `now` is passed in: nothing here looks at a clock. */
export function invitationState(invitation: InvitationStanding, now: number): InvitationState {
  if (invitation.withdrawnAt !== null) return 'withdrawn'
  if (invitation.expiresAt <= now) return 'expired'
  return invitation.usedCount >= invitation.maxUses ? 'used_up' : 'open'
}

/** May this invitation let somebody in now? */
export function letsSomebodyIn(invitation: InvitationStanding, now: number): boolean {
  return invitationState(invitation, now) === 'open'
}

/**
 * May whoever came in with it stay? Time and uses limit new entries; only withdrawing
 * takes access away, so this needs no clock.
 */
export function keepsItsSessions({
  withdrawnAt,
}: Pick<InvitationStanding, 'withdrawnAt'>): boolean {
  return withdrawnAt === null
}
