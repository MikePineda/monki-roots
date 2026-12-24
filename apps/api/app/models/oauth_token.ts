import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import OauthGrant from '#models/oauth_grant'

/** An access or refresh token of a grant, stored as its SHA-256 only. */
export default class OauthToken extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare oauthGrantId: number

  @column()
  declare kind: 'access' | 'refresh'

  @column({ serializeAs: null })
  declare tokenHash: string

  @column()
  declare expiresAt: number

  /** A rotated refresh token keeps its row, so that its replay is recognised. */
  @column()
  declare usedAt: number | null

  @column()
  declare retryCount: number

  @column()
  declare createdAt: number

  @belongsTo(() => OauthGrant)
  declare oauthGrant: BelongsTo<typeof OauthGrant>
}
