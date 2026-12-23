import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'imports'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('tree_id')
        .notNullable()
        .references('id')
        .inTable('trees')
        .onDelete('CASCADE')
        .index()
      table.string('source_format').notNullable()
      table.string('file_sha256', 64).notNullable()
      table.integer('person_count').notNullable()
      table.text('stats_json').notNullable()
      table.text('warnings_json').notNullable()
      // Brotli of the unredacted tree. Private: no route reads it.
      table.binary('source_payload').notNullable()
      table.timestamp('created_at').notNullable()
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
