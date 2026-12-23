import type { LivingPolicy } from '@monkiroots/shared'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

/** What the web app downloads: an import with its living persons redacted. */
export default class Snapshot extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare treeId: number

  @column()
  declare importId: number

  @column()
  declare version: number

  @column()
  declare livingPolicy: LivingPolicy

  /** Brotli of the redacted `TreeSnapshot` JSON. */
  @column({ serializeAs: null })
  declare payloadBr: Buffer

  /** Of the stored, compressed bytes. */
  @column({ columnName: 'payload_sha256' })
  declare payloadSha256: string

  @column()
  declare personCount: number

  /** Size before compression. */
  @column()
  declare rawBytes: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime
}
