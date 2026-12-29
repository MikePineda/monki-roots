import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { invitationState } from '@monkiroots/shared'
import { readRowId } from '#domain/row_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import type TreeInvitation from '#models/tree_invitation'
import { reportingFailures } from '#services/command_output'
import { InvitationRegistry } from '#services/invitation_registry'
import { TreeRegistry } from '#services/tree_registry'

export default class TreeInvitations extends BaseCommand {
  static override commandName = 'tree:invitations'
  static override description = 'List the links into a tree, or withdraw them'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'Number of the link to withdraw, or all' })
  declare revoke?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const invitations = await this.app.container.make(InvitationRegistry)
      const clock = await this.app.container.make(Clock)
      const tree = await registry.require(this.slug)
      if (this.revoke === 'all') {
        const withdrawn = await invitations.withdrawAllOf(tree.id)
        this.logger.success(`Links withdrawn: ${withdrawn}. Whoever came in with them is locked.`)
        return
      }
      if (this.revoke !== undefined) {
        const id = readRowId(this.revoke)
        const withdrawn = id === null ? null : await invitations.withdraw(tree, id)
        if (withdrawn === null) {
          throw new TreeOperationError(
            'E_UNKNOWN_INVITATION',
            'This tree has no link with that number'
          )
        }
        this.logger.success(
          `Link ${id} withdrawn, with those made by whoever came in through it: ${withdrawn} in all.`
        )
        return
      }
      const links = await invitations.of(tree)
      if (links.length === 0) {
        this.logger.info('This tree has no links.')
        return
      }
      const now = clock.now().getTime()
      const table = this.ui
        .table()
        .head(['Number', 'Made', 'Made through', 'Line', 'Expires', 'Uses', 'Last used', 'State'])
      for (const link of links) {
        table.row([
          String(link.id),
          moment(link.createdAt),
          link.parentInvitationId === null ? 'passphrase' : `link ${link.parentInvitationId}`,
          lineOf(link),
          moment(link.expiresAt),
          `${link.usedCount}/${link.maxUses}`,
          link.lastUsedAt === null ? '-' : moment(link.lastUsedAt),
          invitationState(link, now).replace('_', ' '),
        ])
      }
      table.render()
    })
  }
}

/**
 * The link made with the passphrase that this one descends from, which is itself for
 * such a link: what guests may make is counted for each line, and withdrawing that link
 * ends the whole of it. `-` for a link that an older version made and nobody counted yet.
 */
function lineOf(link: TreeInvitation): string {
  const root = link.rootInvitationId ?? (link.parentInvitationId === null ? link.id : null)
  return root === null ? '-' : String(root)
}

function moment(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 16).replace('T', ' ')
}
