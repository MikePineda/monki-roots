import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import OauthGrant from '#models/oauth_grant'

/** A refresh token that was used. It stays as long as its grant: it is what tells a replay. */
export default class OauthUsedRefreshToken extends BaseModel {
  static override selfAssignPrimaryKey = true

  @column({ isPrimary: true, serializeAs: null })
  declare tokenHash: string

  @column()
  declare oauthGrantId: number

  @column()
  declare usedAt: number

  /** What the pair it gave was made with, until that pair refreshes or no retry is taken any more. */
  @column({ serializeAs: null })
  declare salt: string | null

  @belongsTo(() => OauthGrant)
  declare oauthGrant: BelongsTo<typeof OauthGrant>
}
