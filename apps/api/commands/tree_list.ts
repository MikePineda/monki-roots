import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { TreeRegistry } from '#services/tree_registry'

export default class TreeList extends BaseCommand {
  static override commandName = 'tree:list'
  static override description = 'List the trees of this instance'
  static override options: CommandOptions = { startApp: true }

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const trees = await registry.list()
      if (trees.length === 0) {
        this.logger.info('No trees yet. Create one with tree:create.')
        return
      }
      const table = this.ui.table().head(['Slug', 'Name', 'Persons', 'Version', 'Snapshot of'])
      for (const { slug, name, personCount, version, snapshotAt } of trees) {
        table.row([
          slug,
          name,
          String(personCount ?? '-'),
          String(version ?? '-'),
          snapshotAt ?? '-',
        ])
      }
      table.render()
    })
  }
}
