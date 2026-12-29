import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { askPassphrase } from '#services/passphrase_prompt'
import { TreeRegistry } from '#services/tree_registry'

export default class TreePassphrase extends BaseCommand {
  static override commandName = 'tree:passphrase'
  static override description =
    'Change the passphrase of a tree, lock every device, withdraw every link and disconnect its assistants'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      await registry.require(this.slug)
      await registry.changePassphrase(this.slug, await askPassphrase(this))
      this.logger.success(
        `Passphrase of ${this.slug} changed. Every device is locked, every link withdrawn and every assistant disconnected.`
      )
    })
  }
}
