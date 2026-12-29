import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Links into a tree (docs/CONTRACTS.md, "Invitations"). The secret of a link is
 * stored only as its SHA-256, and so is the key of the device that made it.
 * Nothing here is about whoever opens one. Every moment is a whole number of
 * epoch milliseconds, like those of the assistants.
 */
export default class extends BaseSchema {
  override async up() {
    this.schema.createTable('tree_invitations', (table) => {
      table.increments('id').notNullable()
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table.string('secret_hash', 64).notNullable().unique()
      // The passphrase of the tree when it was made: a new one ends the link.
      table.string('passphrase_generation').notNullable()
      table.string('maker_key_hash', 64).notNullable()
      // The link its maker came in with; null for the passphrase. Rows are never
      // deleted alone, so the chain to withdraw is never broken.
      table
        .integer('parent_invitation_id')
        .nullable()
        .references('id')
        .inTable('tree_invitations')
        .onDelete('CASCADE')
        .index()
      table.integer('max_uses').notNullable()
      table.integer('used_count').notNullable().defaultTo(0)
      table.bigInteger('last_used_at').nullable()
      table.bigInteger('withdrawn_at').nullable()
      table.bigInteger('expires_at').notNullable()
      table.bigInteger('created_at').notNullable()
      table.index(['tree_id', 'maker_key_hash', 'created_at'])
      table.index(['tree_id', 'withdrawn_at', 'expires_at'])
    })
  }

  override async down() {
    this.schema.dropTable('tree_invitations')
  }
}
