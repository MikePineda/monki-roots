import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import {
  printCorrectionReport,
  printPersonDetailReport,
  printPlaceReport,
  printWarningCounts,
  reportingFailures,
  warnIfIncomplete,
} from '#services/command_output'
import { TreeImporter } from '#services/tree_importer'

export default class ImportTree extends BaseCommand {
  static override commandName = 'tree:import'
  static override description = 'Import an export document or a tree pack into a tree'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @args.string({ description: 'Export document or tree pack (.json or .json.gz)' })
  declare file: string

  override async run() {
    await reportingFailures(this, async () => {
      const importer = await this.app.container.make(TreeImporter)
      const report = await importer.import(this.slug, this.file)
      if (report.status === 'unchanged') {
        this.logger.info(`unchanged: version ${report.version} was made from this file`)
        return
      }
      const { stats } = report
      this.logger.info(`format: ${report.format}`)
      this.logger.info(`persons: ${report.personCount} (${stats.livingPersons} living)`)
      this.logger.info(`ancestors: ${stats.distinctAncestors}`)
      this.logger.info(`generations: ${stats.deepestGeneration}`)
      this.logger.info(`stored bytes: ${report.sourceBytes}, served bytes: ${report.servedBytes}`)
      printPersonDetailReport(this, report.details)
      printPlaceReport(this, report.places)
      if (report.corrections.corrections > 0) {
        this.logger.info(
          `corrections of places kept and applied: ${report.corrections.corrections}`
        )
        printCorrectionReport(this, report.corrections)
      }
      printWarningCounts(this, report.warningCounts)
      warnIfIncomplete(this, report.isComplete)
      this.logger.success(`Imported. Serving version ${report.version}.`)
    })
  }
}
