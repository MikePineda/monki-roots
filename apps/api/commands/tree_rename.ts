import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { TreeRenamer } from '#services/tree_renamer'

export default class TreeRename extends BaseCommand {
  static override commandName = 'tree:rename'
  static override description =
    'Change the address of a tree, its name or both, and nothing else of it'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug the tree has now' })
  declare slug: string

  @flags.string({
    flagName: 'slug',
    description: 'Its new address: lowercase letters, digits and hyphens',
  })
  declare newSlug?: string

  @flags.string({ description: 'Its new name' })
  declare name?: string

  override async run() {
    await reportingFailures(this, async () => {
      const { slug, newSlug, name } = this
      const renamer = await this.app.container.make(TreeRenamer)
      await renamer.rename(slug, { slug: newSlug, name })
      if (newSlug !== undefined) {
        this.logger.info('The old address answers like one that never existed.')
        this.logger.info(
          'Devices that were inside stay inside, at the new address: send it to them. tree:passphrase locks them out.'
        )
        this.logger.info(
          'Links that were sent have the old address and open nothing: make new ones.'
        )
        this.logger.info('Assistants stay connected.')
      }
      const saved = name === undefined ? '' : ' Its new name is saved.'
      this.logger.success(`The tree is at /t/${newSlug ?? slug}.${saved}`)
    })
  }
}
