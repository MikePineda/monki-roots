import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import OauthClient from '#models/oauth_client'
import Tree from '#models/tree'

/** An assistant that may read one tree. Its tokens hang from it: revoking it ends them all. */
export default class OauthGrant extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  @column()
  declare oauthClientId: number

  /** Where the code went, which is what tells the kind of client. */
  @column()
  declare redirectUri: string

  /** That of the tree when it was approved. Another one there ends the grant. */
  @column({ serializeAs: null })
  declare passphraseGeneration: string

  @column()
  declare lastUsedAt: number | null

  @column()
  declare revokedAt: number | null

  /** Its tokens end with it, and the person is asked again. */
  @column()
  declare expiresAt: number

  @column()
  declare createdAt: number

  @belongsTo(() => OauthClient)
  declare oauthClient: BelongsTo<typeof OauthClient>

  @belongsTo(() => Tree)
  declare tree: BelongsTo<typeof Tree>
}
