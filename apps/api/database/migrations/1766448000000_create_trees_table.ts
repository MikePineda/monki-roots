import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'trees'

  override async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('slug', 40).notNullable().unique()
      table.string('name').notNullable()
      table.string('root_person_id').notNullable()
      table.string('passphrase_hash').notNullable()
      table.integer('passphrase_version').notNullable().defaultTo(1)
      table.string('living_policy').notNullable().defaultTo('name_only')
      table.integer('legend_cutoff_year').notNullable().defaultTo(1500)
      // No foreign key: snapshots point at trees already, and the pruning never
      // deletes the current one.
      table.integer('current_snapshot_id').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').notNullable()
    })
  }

  override async down() {
    this.schema.dropTable(this.tableName)
  }
}
