import { args, BaseCommand } from '@adonisjs/core/ace'
import { reportingFailures } from '#services/command_output'
import { inspectSnapshot } from '#services/snapshot_inspector'

/** Runs without starting the app: a restore drill happens on another machine. */
export default class DbVerifySnapshot extends BaseCommand {
  static override commandName = 'db:verify-snapshot'
  static override description = 'Check a copy made by db:snapshot and count what it holds'

  @args.string({ description: 'Snapshot (.sqlite.gz)' })
  declare file: string

  override async run() {
    await reportingFailures(this, async () => {
      const { schemaVersion, rowCounts } = await inspectSnapshot(this.file)
      this.logger.info('integrity: ok')
      this.logger.info(`schema: ${schemaVersion}`)
      for (const [table, count] of Object.entries(rowCounts)) {
        this.logger.info(`${table}: ${count}`)
      }
      this.logger.success('The snapshot can be restored')
    })
  }
}
