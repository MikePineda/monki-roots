import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'snapshots'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table
        .integer('import_id')
        .notNullable()
        .references('id')
        .inTable('imports')
        .onDelete('CASCADE')
        .index()
      table.integer('version').notNullable()
      table.string('living_policy').notNullable()
      // Brotli of the redacted snapshot, served byte for byte.
      table.binary('payload_br').notNullable()
      table.string('payload_sha256', 64).notNullable()
      table.integer('person_count').notNullable()
      table.integer('raw_bytes').notNullable()
      table.timestamp('created_at').notNullable()
      table.unique(['tree_id', 'version'])
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
