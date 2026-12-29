import { BaseModel, column } from '@adonisjs/lucid/orm'

/** A note that somebody inside a tree sent to whoever keeps it. */
export default class TreeFeedback extends BaseModel {
  static override table = 'tree_feedback'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  /** Of the session that sent it: what ties it to what that visitor said. */
  @column({ serializeAs: null })
  declare sessionKey: string

  /** The link its sender came in with; `null` for the passphrase and when nothing tells. */
  @column({ serializeAs: null })
  declare invitationId: number | null

  @column()
  declare personId: string | null

  @column()
  declare page: string | null

  @column({ serializeAs: null })
  declare text: string

  @column()
  declare state: string

  @column()
  declare createdAt: number
}
