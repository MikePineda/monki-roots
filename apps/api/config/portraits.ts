import { fileURLToPath } from 'node:url'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { portraitsFolder } from '#services/portraits_folder'

const portraitsConfig = {
  folder: portraitsFolder(fileURLToPath(app.appRoot), env.get('DB_PATH')),
}

export default portraitsConfig
