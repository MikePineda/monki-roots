import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'trees'

  /** Nobody asked for them yet, so no tree shows the portraits of its living persons. */
  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('living_portraits_shown').notNullable().defaultTo(false)
    })
  }

  /** By hand: knex would copy the table and drop the old one, and the imports with it. */
  override async down() {
    this.schema.raw('alter table trees drop column living_portraits_shown')
  }
}
