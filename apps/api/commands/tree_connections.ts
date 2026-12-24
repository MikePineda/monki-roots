import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { clientTrust } from '#domain/oauth/redirect_uri'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { OauthPruner } from '#services/oauth/oauth_pruner'
import { TreeRegistry } from '#services/tree_registry'

export default class TreeConnections extends BaseCommand {
  static override commandName = 'tree:connections'
  static override description = 'List the assistants connected to a tree, or disconnect them'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'Number of the connection to end, or all' })
  declare revoke?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const grants = await this.app.container.make(GrantRegistry)
      const tree = await registry.require(this.slug)
      if (this.revoke === 'all') {
        this.logger.success(`Assistants disconnected: ${await grants.revokeAllOf(tree.id)}`)
        return
      }
      // Or one that ended by itself would still look connected.
      const pruner = await this.app.container.make(OauthPruner)
      await pruner.prune()
      const connections = await grants.of(tree)
      if (this.revoke !== undefined) {
        const connection = connections.find(({ id }) => String(id) === this.revoke)
        if (connection === undefined || !(await grants.revoke(connection.id))) {
          throw new TreeOperationError(
            'E_UNKNOWN_CONNECTION',
            'This tree has no open connection with that number'
          )
        }
        this.logger.success(`Connection ${connection.id} ended.`)
        return
      }
      if (connections.length === 0) {
        this.logger.info('No assistant is connected to this tree.')
        return
      }
      const table = this.ui.table().head(['Number', 'Client', 'Since', 'Last used', 'State'])
      for (const grant of connections) {
        table.row([
          String(grant.id),
          // By where its answers go. A name it gave itself would prove nothing.
          clientKind(grant.redirectUri),
          moment(grant.createdAt),
          grant.lastUsedAt === null ? '-' : moment(grant.lastUsedAt),
          grants.isOpen(grant, tree) ? 'connected' : 'ended',
        ])
      }
      table.render()
    })
  }
}

function clientKind(redirectUri: string): string {
  const { trust, displayName, host } = clientTrust(redirectUri, null)
  if (trust === 'known') return displayName
  return trust === 'local' ? 'a program on a computer' : `unknown (${host})`
}

function moment(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 16).replace('T', ' ')
}
