import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What a visitor of a tree says about themselves (docs/CONTRACTS.md, "Visitors"):
 * one row for each session, changed in place. It is what they typed and chose, and
 * nothing the server learned by itself: no address, no browser. The session is
 * kept as a hash of its cookie entry.
 */
export default class extends BaseSchema {
  override async up() {
    this.schema.createTable('tree_visitors', (table) => {
      table.increments('id').notNullable()
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table.string('session_key', 64).notNullable()
      // The link they came in with; null for the passphrase. The row outlives
      // the withdrawal of the link, which is never deleted alone.
      table
        .integer('invitation_id')
        .nullable()
        .references('id')
        .inTable('tree_invitations')
        .onDelete('SET NULL')
      table.string('name', 120).nullable()
      table.string('side', 16).nullable()
      // person, descendant or other: which of the columns below say something.
      table.string('identity_kind', 16).notNullable()
      table.text('person_id').nullable()
      table.string('through', 3).nullable()
      table.text('partner_id').nullable()
      table.string('note', 280).nullable()
      table.bigInteger('created_at').notNullable()
      table.bigInteger('updated_at').notNullable()
      table.unique(['tree_id', 'session_key'])
      table.index(['tree_id', 'updated_at'])
    })
  }

  override async down() {
    this.schema.dropTable('tree_visitors')
  }
}
