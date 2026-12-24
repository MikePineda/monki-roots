import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import OauthGrant from '#models/oauth_grant'

/**
 * An access token, or the refresh token that a grant has not used yet, as its SHA-256
 * only. A used one moves to `OauthUsedRefreshToken`.
 */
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

  @column()
  declare createdAt: number

  @belongsTo(() => OauthGrant)
  declare oauthGrant: BelongsTo<typeof OauthGrant>
}
