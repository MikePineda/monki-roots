import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * "Something is not right" (docs/CONTRACTS.md, "Feedback"): notes that people
 * inside a tree send to whoever keeps it. A note is tied to what its sender said
 * about themselves by the hash of the session, and to nothing else about them.
 */
export default class extends BaseSchema {
  override async up() {
    this.schema.createTable('tree_feedback', (table) => {
      table.increments('id').notNullable()
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table.string('session_key', 64).notNullable()
      table.text('person_id').nullable()
      table.string('page', 32).nullable()
      table.string('text', 1000).notNullable()
      table.string('state', 8).notNullable().defaultTo('new')
      table.bigInteger('created_at').notNullable()
      table.index(['tree_id', 'created_at'])
      table.index(['tree_id', 'state'])
    })
  }

  override async down() {
    this.schema.dropTable('tree_feedback')
  }
}
