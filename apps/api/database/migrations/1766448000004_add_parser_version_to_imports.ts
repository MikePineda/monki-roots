import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'imports'

  /** 1 is the parser from before this column. */
  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('parser_version').notNullable().defaultTo(1)
    })
  }

  /** By hand: knex would copy the table and drop the old one, and the snapshots with it. */
  override async down() {
    this.schema.raw('alter table imports drop column parser_version')
  }
}
