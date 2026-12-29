import { BaseModel, column } from '@adonisjs/lucid/orm'

/**
 * What one session of a tree said about whoever uses it. All of it was typed or chosen
 * by them. Nothing here is serialized by itself: `visitorRecord` says what leaves.
 */
export default class TreeVisitor extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  /** `sessionKey` of the cookie entry: a hash, which opens nothing. */
  @column({ serializeAs: null })
  declare sessionKey: string

  /** The link they came in with; `null` for the passphrase. */
  @column()
  declare invitationId: number | null

  @column({ serializeAs: null })
  declare name: string | null

  @column()
  declare side: string | null

  /** `person`, `descendant` or `other`. */
  @column()
  declare identityKind: string

  /** The person they are, descend from, or are close to. */
  @column()
  declare personId: string | null

  @column()
  declare through: string | null

  @column()
  declare partnerId: string | null

  @column({ serializeAs: null })
  declare note: string | null

  @column()
  declare createdAt: number

  @column()
  declare updatedAt: number
}
