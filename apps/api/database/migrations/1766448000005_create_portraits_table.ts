import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'portraits'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // Of the tree and not of an import: a new import or a rollback keeps them.
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table.string('person_id').notNullable()
      // Names the file, which is outside the database.
      table.string('sha256', 64).notNullable()
      table.integer('bytes').notNullable()
      table.integer('width').notNullable()
      table.integer('height').notNullable()
      table.timestamp('created_at').notNullable()
      table.unique(['tree_id', 'person_id'])
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
