import { BaseCommand } from '@adonisjs/core/ace'
import { COMPRESSED_FOLDER, compressStaticFiles } from '#services/static_compressor'

/** A step of the image build, after the web app is in `public/`. The app never runs it. */
export default class StaticCompress extends BaseCommand {
  static override commandName = 'static:compress'
  static override description = 'Write the Brotli and gzip copies of the files in public/'

  override async run() {
    const count = await compressStaticFiles(
      this.app.publicPath(),
      this.app.makePath(COMPRESSED_FOLDER)
    )
    this.logger.success(`${count} files compressed`)
  }
}
