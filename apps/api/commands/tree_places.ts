import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { TreeOperationError } from '#domain/tree_operation_error'
import { printCorrectionReport, reportingFailures } from '#services/command_output'
import { PlaceCorrector } from '#services/place_corrector'

export default class TreePlaces extends BaseCommand {
  static override commandName = 'tree:places'
  static override description = 'Load your corrections of the places of a tree'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @args.string({ description: 'File of corrections (.json or .json.gz)', required: false })
  declare file?: string

  @flags.boolean({ description: 'Remove every correction of the tree. Takes no file' })
  declare clear?: boolean

  override async run() {
    await reportingFailures(this, async () => {
      const { slug, file, clear = false } = this
      const corrector = await this.app.container.make(PlaceCorrector)
      if (clear) {
        if (file !== undefined) throw wrongOptions('--clear takes no file')
        const { version, removed } = await corrector.clear(slug)
        this.logger.info(`corrections removed: ${removed}`)
        this.logger.success(`${slug} has no corrections. ${served(version)}`)
        return
      }
      if (file === undefined) throw wrongOptions('Name a file of corrections, or use --clear')

      const { version, report, corrections } = await corrector.load(slug, file)
      this.logger.info(`corrections: ${corrections}`)
      if (report !== null) printCorrectionReport(this, report)
      this.logger.success(`Corrections of ${slug} saved. ${served(version)}`)
    })
  }
}

function served(version: number | null): string {
  return version === null ? 'It has no snapshot yet.' : `Serving version ${version}.`
}

function wrongOptions(message: string): TreeOperationError {
  return new TreeOperationError('E_INVALID_PLACES_OPTIONS', message)
}
