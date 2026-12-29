import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The link that somebody with the passphrase made and that a link of a guest descends
 * from, however many links are between: what guests may make is counted for each such
 * line. Null for a link made with the passphrase, which is the root of its own line.
 *
 * No reference: to add one, knex would copy the table and drop the old one. A version
 * from before this column writes rows without it: `InvitationRegistry` gives them their
 * root before it counts.
 */
export default class extends BaseSchema {
  protected tableName = 'tree_invitations'

  override async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.integer('root_invitation_id').nullable()
      table.index(['root_invitation_id', 'created_at'], 'tree_invitations_root_created_index')
    })
    this.schema.raw(
      `with recursive line(id, root) as (
         select id, id from tree_invitations where parent_invitation_id is null
         union all
         select made.id, line.root from tree_invitations made
           join line on made.parent_invitation_id = line.id
       )
       update tree_invitations
          set root_invitation_id = (select root from line where line.id = tree_invitations.id)
        where parent_invitation_id is not null`
    )
  }

  /** By hand, like every column taken away from a table that others point at. */
  override async down() {
    this.schema.raw('drop index tree_invitations_root_created_index')
    this.schema.raw('alter table tree_invitations drop column root_invitation_id')
  }
}
