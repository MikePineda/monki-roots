import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import { printWarningCounts, reportingFailures } from '#services/command_output'
import { writeTreePack } from '#services/tree_pack_writer'

/** Runs without starting the app: it needs no database and no environment. */
export default class TreePack extends BaseCommand {
  static override commandName = 'tree:pack'
  static override description = 'Turn an export document into a tree pack to copy to the server'

  @args.string({ description: 'Export document (.json or .json.gz)' })
  declare file: string

  @flags.string({ description: 'File to write, ending in .tree.json.gz', required: true })
  declare out: string

  override async run() {
    await reportingFailures(this, async () => {
      const report = await writeTreePack(this.file, this.out)
      printWarningCounts(this, report.warningCounts)
      this.logger.success(`Packed ${report.personCount} persons in ${report.bytes} bytes`)
      this.logger.warning('The pack is not redacted: treat it like the export')
    })
  }
}
