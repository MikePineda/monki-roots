import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'trees'

  /** Off until the owner says so: an assistant sends what it reads to another company. */
  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('assistants_allowed').notNullable().defaultTo(false)
    })
  }

  /** By hand: knex would copy the table and drop the old one, and the imports with it. */
  override async down() {
    this.schema.raw('alter table trees drop column assistants_allowed')
  }
}
