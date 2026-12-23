import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { reportingFailures } from '#services/command_output'
import { DatabaseSnapshotter } from '#services/database_snapshotter'
import type { SnapshotSettings } from '#services/database_snapshotter'

export default class DbSnapshot extends BaseCommand {
  static override commandName = 'db:snapshot'
  static override description = 'Write a consistent, compressed copy of the database to back up'
  static override options: CommandOptions = { startApp: true }

  override async run() {
    await reportingFailures(this, async () => {
      const snapshotter = await this.app.container.make(DatabaseSnapshotter)
      const settings = this.app.config.get<SnapshotSettings>('backup')
      const { file, bytes, seconds, kept, removed } = await snapshotter.take(settings)
      this.logger.success(
        `${file}: ${bytes} bytes in ${seconds.toFixed(1)} s, ${kept} kept, ${removed} removed`
      )
    })
  }
}
