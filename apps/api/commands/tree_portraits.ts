import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { PortraitLoader } from '#services/portrait_loader'

export default class TreePortraits extends BaseCommand {
  static override commandName = 'tree:portraits'
  static override description = 'Load the portraits of a tree from a portrait pack'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @args.string({ description: 'Portrait pack: a .tar of <person id>.webp', required: false })
  declare file?: string

  @flags.boolean({ description: 'Remove the portraits of everybody who is not in the pack' })
  declare prune?: boolean

  @flags.boolean({ description: 'Remove every portrait of the tree. Takes no file' })
  declare clear?: boolean

  override async run() {
    await reportingFailures(this, async () => {
      const { slug, file, prune = false, clear = false } = this
      const loader = await this.app.container.make(PortraitLoader)
      if (clear) {
        if (file !== undefined || prune) throw wrongOptions('--clear takes no file and no --prune')
        const { removed, deleted, foreign } = await loader.clear(slug)
        this.logger.info(`removed: ${removed}`)
        this.logger.info(`files deleted: ${deleted}`)
        this.#tellForeign(foreign)
        this.logger.success(`${slug} has no portraits.`)
        return
      }
      if (file === undefined) throw wrongOptions('Name a portrait pack, or use --clear')

      const report = await loader.load(slug, file, { prune })
      this.logger.info(`stored: ${report.stored}`)
      this.logger.info(`replaced: ${report.replaced}`)
      this.logger.info(`unchanged: ${report.unchanged}`)
      this.logger.info(`repaired: ${report.repaired}`)
      this.logger.info(`skipped, not in the import: ${report.skippedUnknown}`)
      this.logger.info(`removed: ${report.removed}`)
      this.logger.info(`bytes stored: ${report.bytes}`)
      if (report.unnameable > 0) {
        this.logger.info(`persons whose id cannot name a portrait: ${report.unnameable}`)
      }
      this.#tellForeign(report.foreign)
      this.logger.success(`Portraits of ${slug} loaded.`)
    })
  }

  /** A count only: a name may be somebody's. */
  #tellForeign(foreign: number): void {
    if (foreign > 0) this.logger.info(`not ours, left alone: ${foreign}`)
  }
}

function wrongOptions(message: string): TreeOperationError {
  return new TreeOperationError('E_INVALID_PORTRAIT_OPTIONS', message)
}
