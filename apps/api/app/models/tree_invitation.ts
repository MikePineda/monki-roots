import { BaseModel, column } from '@adonisjs/lucid/orm'

/**
 * A link into one tree. Whoever opens it is let in without the passphrase. A row says
 * nothing about them: it counts how often it was used and when last.
 */
export default class TreeInvitation extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  /** SHA-256 of the secret, which is told once and never stored. */
  @column({ serializeAs: null })
  declare secretHash: string

  /** That of the tree when it was made. Another one there ends the link. */
  @column({ serializeAs: null })
  declare passphraseGeneration: string

  /** SHA-256 of the key of the device that made it. */
  @column({ serializeAs: null })
  declare makerKeyHash: string

  /** The link its maker came in with; `null` when that was the passphrase. */
  @column()
  declare parentInvitationId: number | null

  /**
   * The link made with the passphrase that this one descends from, through any number
   * of links; `null` when this one was made with the passphrase.
   */
  @column()
  declare rootInvitationId: number | null

  @column()
  declare maxUses: number

  @column()
  declare usedCount: number

  @column()
  declare lastUsedAt: number | null

  @column()
  declare withdrawnAt: number | null

  @column()
  declare expiresAt: number

  @column()
  declare createdAt: number
}
