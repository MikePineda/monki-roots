import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The link the sender of a note came in with, as `tree_visitors` has it, so that the
 * owner can erase what one line of links left. Null for the passphrase, and for a note
 * of before whose sender never said who they are: nothing tells how they came in.
 *
 * No reference: to add one, knex would copy the table and drop the old one.
 */
export default class extends BaseSchema {
  protected tableName = 'tree_feedback'

  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('invitation_id').nullable()
    })
    this.schema.raw(
      `update tree_feedback
          set invitation_id = (
            select said.invitation_id from tree_visitors said
             where said.tree_id = tree_feedback.tree_id
               and said.session_key = tree_feedback.session_key
          )`
    )
  }

  /** By hand: knex would copy the table and drop the old one. */
  override async down() {
    this.schema.raw('alter table tree_feedback drop column invitation_id')
  }
}
