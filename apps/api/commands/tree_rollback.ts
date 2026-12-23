import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { SnapshotRollback } from '#services/snapshot_rollback'

export default class TreeRollback extends BaseCommand {
  static override commandName = 'tree:rollback'
  static override description = 'Serve the previous snapshot of a tree again'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  override async run() {
    await reportingFailures(this, async () => {
      const rollback = await this.app.container.make(SnapshotRollback)
      this.logger.success(`Serving version ${await rollback.run(this.slug)}.`)
    })
  }
}
