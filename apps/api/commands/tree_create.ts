import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { askPassphrase } from '#services/passphrase_prompt'
import { TreeRegistry } from '#services/tree_registry'

export default class TreeCreate extends BaseCommand {
  static override commandName = 'tree:create'
  static override description = 'Create an empty tree and set its family passphrase'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Its address: lowercase letters, digits and hyphens' })
  declare slug: string

  @flags.string({ description: 'Name of the tree', required: true })
  declare name: string

  @flags.string({ description: 'Id of the person the tree starts from', required: true })
  declare root: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const { slug, name, root: rootPersonId } = this
      const details = await registry.assertAvailable({ slug, name, rootPersonId })
      await registry.create(details, await askPassphrase(this))
      this.logger.success(`Tree ${slug} created. Next: node ace tree:import ${slug} <file>`)
    })
  }
}
