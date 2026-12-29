import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { describeAssistants } from '#domain/assistants_setting'
import { describeLiving } from '#domain/living_portraits'
import { isOutdatedImport } from '#domain/tree_import/outdated_import'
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
      const table = this.ui
        .table()
        .head([
          'Slug',
          'Name',
          'Persons',
          'Version',
          'Snapshot of',
          'Import',
          'Living',
          'Assistants',
          'Links',
          'Corrections',
          'Portraits',
        ])
      for (const tree of trees) {
        const {
          slug,
          name,
          personCount,
          version,
          snapshotAt,
          parserVersion,
          portraitCount,
          correctionCount,
          invitationCount,
        } = tree
        table.row([
          slug,
          name,
          String(personCount ?? '-'),
          String(version ?? '-'),
          snapshotAt ?? '-',
          parserVersion === null ? '-' : isOutdatedImport(parserVersion) ? 'import again' : 'ok',
          describeLiving(tree),
          describeAssistants(tree),
          String(invitationCount),
          String(correctionCount),
          String(portraitCount),
        ])
      }
      table.render()
    })
  }
}
