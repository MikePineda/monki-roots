import type { LivingPolicy } from '@monkiroots/shared'
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

/** A family tree and its gate. What it holds is in its imports and snapshots. */
export default class Tree extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare slug: string

  @column()
  declare name: string

  @column()
  declare rootPersonId: string

  @column({ serializeAs: null })
  declare passphraseHash: string

  /** How many passphrases the tree has had. Only to show: a restored backup counts again. */
  @column()
  declare passphraseVersion: number

  /** Random, new with every passphrase. A cookie with another one opens nothing. */
  @column({ serializeAs: null })
  declare passphraseGeneration: string

  @column()
  declare livingPolicy: LivingPolicy

  /** Whether living persons keep their portrait under a policy other than `full`. */
  @column({ consume: Boolean })
  declare livingPortraitsShown: boolean

  /** Whether an assistant may be connected to it. Off until the owner says so. */
  @column({ consume: Boolean })
  declare assistantsAllowed: boolean

  @column()
  declare legendCutoffYear: number

  @column()
  declare currentSnapshotId: number | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
