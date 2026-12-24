import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import OauthClient from '#models/oauth_client'

/** An assistant's question waiting on the consent page and, once approved, its one-time code. */
export default class OauthAuthorizationRequest extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column({ serializeAs: null })
  declare requestHash: string

  /** The browser it was asked in, the only one that may answer it. */
  @column({ serializeAs: null })
  declare browserHash: string

  @column()
  declare oauthClientId: number

  @column()
  declare redirectUri: string

  @column()
  declare state: string | null

  @column()
  declare codeChallenge: string

  @column()
  declare expiresAt: number

  @column()
  declare decidedAt: number | null

  @column()
  declare oauthGrantId: number | null

  @column({ serializeAs: null })
  declare codeHash: string | null

  @column()
  declare codeExpiresAt: number | null

  @column()
  declare codeUsedAt: number | null

  @column()
  declare createdAt: number

  @belongsTo(() => OauthClient)
  declare oauthClient: BelongsTo<typeof OauthClient>
}
