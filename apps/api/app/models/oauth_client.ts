import { BaseModel, column } from '@adonisjs/lucid/orm'

/**
 * A program that registered itself to ask for access (RFC 7591). It has no
 * secret, and its name is what it calls itself: never proof of who it is.
 */
export default class OauthClient extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare clientId: string

  @column()
  declare clientName: string | null

  @column({
    prepare: (uris: string[]) => JSON.stringify(uris),
    consume: (text: string) => JSON.parse(text),
  })
  declare redirectUris: string[]

  /** Epoch milliseconds, like every moment of the OAuth tables. */
  @column()
  declare lastGrantedAt: number | null

  @column()
  declare createdAt: number
}
