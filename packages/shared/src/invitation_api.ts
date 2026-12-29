import type { InvitationState } from './domain/visitor/invitation_state.ts'

/**
 * The header of the routes that make, list and withdraw invitations: a random text that
 * the web app keeps on the device, 22 to 128 letters, digits, `-` and `_`. It says which
 * invitations this device made, and never travels in an address.
 */
export const DEVICE_KEY_HEADER = 'X-Device-Key'

/** What anybody inside may know of an invitation. Never its secret, nor who made it. */
export interface InvitationView {
  id: number
  /** ISO 8601, like every moment here. */
  createdAt: string
  expiresAt: string
  /** How many devices came in with it, and how many may. */
  usedCount: number
  maxUses: number
  lastUsedAt: string | null
  withdrawnAt: string | null
  /** When the answer was made. */
  state: InvitationState
}

/**
 * The answer to `POST /api/v1/trees/:slug/invitations`, whose body is `{}`, and the only
 * time the secret is told: no later answer has it.
 */
export interface CreatedInvitation {
  invitation: InvitationView
  /** Goes into the fragment of the link, which no server sees. */
  secret: string
}

/** `GET /api/v1/trees/:slug/invitations`: those this device made, newest first. */
export interface InvitationList {
  invitations: InvitationView[]
}

/**
 * Body of `POST /api/v1/trees/:slug/invitations/redeem`. The answer is the `TreeSummary`
 * of an unlocked tree, with the cookie, as for the passphrase.
 */
export interface RedeemInvitationRequest {
  secret: string
}
