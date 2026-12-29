import { randomBytes } from 'node:crypto'
import Factory from '@adonisjs/lucid/factories'
import { INVITATION_TERMS } from '@monkiroots/shared'
import { hashSecret, newSecret } from '#domain/oauth/secrets'
import TreeInvitation from '#models/tree_invitation'

const DAY_MS = 24 * 60 * 60 * 1000

/** The key of the device that made every invitation of the factory, unless a test says another. */
export const FACTORY_DEVICE_KEY = 'quimbo-device-key-0123456789'

/**
 * A link that somebody with the passphrase just made. It needs `treeId` and the tree's
 * `passphraseGeneration`; a test that opens it merges the hash of a secret it knows
 * (`tests/support/invitations.ts`).
 */
export const TreeInvitationFactory = Factory.define(TreeInvitation, () => {
  const createdAt = Date.now()
  return {
    secretHash: hashSecret(newSecret('invitation')),
    passphraseGeneration: randomBytes(16).toString('hex'),
    makerKeyHash: hashSecret(FACTORY_DEVICE_KEY),
    parentInvitationId: null,
    rootInvitationId: null,
    maxUses: INVITATION_TERMS.maxUses,
    usedCount: 0,
    lastUsedAt: null,
    withdrawnAt: null,
    expiresAt: createdAt + INVITATION_TERMS.lifetimeMs,
    createdAt,
  }
})
  .state('expired', (invitation) => {
    invitation.createdAt -= 31 * DAY_MS
    invitation.expiresAt = invitation.createdAt + INVITATION_TERMS.lifetimeMs
  })
  .state('usedUp', (invitation) => {
    invitation.usedCount = invitation.maxUses
    invitation.lastUsedAt = invitation.createdAt
  })
  .state('withdrawn', (invitation) => {
    invitation.withdrawnAt = invitation.createdAt
  })
  .build()
