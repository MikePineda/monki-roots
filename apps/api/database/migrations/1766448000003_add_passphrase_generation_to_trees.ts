import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'trees'

  /** Every tree gets its own token. The empty default opens nothing. */
  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('passphrase_generation', 64).notNullable().defaultTo('')
    })
    this.schema.raw('update trees set passphrase_generation = lower(hex(randomblob(16)))')
  }

  /** By hand: knex would copy the table and drop the old one, and the imports with it. */
  override async down() {
    this.schema.raw('alter table trees drop column passphrase_generation')
  }
}
