import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import env from '#start/env'
import app from '@adonisjs/core/services/app'

/** Next to the database, so the same volume and the same backup hold both. */
const portraitsConfig = {
  folder: join(dirname(resolve(fileURLToPath(app.appRoot), env.get('DB_PATH'))), 'portraits'),
}

export default portraitsConfig
