import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'place_corrections'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      // Never used twice, so the last one tells whether the list is still the same.
      table.increments('id')
      // Of the tree and not of an import: a new import or a rollback keeps them.
      table
        .integer('tree_id')
        .notNullable()
        .references('id')
        .inTable('trees')
        .onDelete('CASCADE')
        .index()
      table.text('place').notNullable()
      table.text('standard').nullable()
      // `"all"` or a list of whole numbers, as JSON.
      table.text('centuries').notNullable()
      table.string('country', 2).nullable()
      table.timestamp('created_at').notNullable()
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
